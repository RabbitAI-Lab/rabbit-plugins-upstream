import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  ApiError, collectPages, errorDetail, readTranscripts, resolveGene, validTranscriptList,
} from './api.mjs';
import { checkGeneCytoband } from './gene-cytoband.mjs';
import { toCsv } from './local-data.mjs';

export const SECTIONS = [
  'basic',
  'models',
  'diseases',
  'transcripts',
  'homologys',
  'expression',
  'protein-interaction',
  'drugs',
  'references',
];
const LISTS = new Set(['models', 'diseases', 'protein-interaction', 'drugs', 'references']);

const EXPRESSION_UNITS = { cell: 'nTPM', tissue: 'RPKM' };
const hasExpressionRows = (response) => Array.isArray(response?.data?.data);
const expressionPanelComplete = (panel) => hasExpressionRows(panel) || panel?.status === 'no_data';

function sectionComplete(section, value) {
  if (value?.status === 'not_applicable') return true;
  if (value?.status !== 'complete') return false;
  if (section === 'transcripts') return validTranscriptList(value);
  if (section === 'expression')
    return Object.keys(EXPRESSION_UNITS).every((key) => expressionPanelComplete(value[key]));
  return true;
}

async function fetchExpression(client, endpoint, result, save) {
  for (const kind of Object.keys(EXPRESSION_UNITS)) {
    if (expressionPanelComplete(result[kind])) continue;
    try {
      const query = kind === 'tissue' ? { mode: 'organization' } : undefined;
      const response = await client.request('GET', endpoint, undefined, query);
      if (!hasExpressionRows(response))
        throw new ApiError('expression_schema_changed', null, response.source);
      result[kind] = { status: 'complete', ...response };
    } catch (error) {
      const detail = errorDetail(error, `gene_section:expression:${kind}`);
      const noData = detail.kind === 'application_error' && detail.http_status === 200 &&
        detail.application_code === 4041 && detail.message_code === 'M404110001';
      result[kind] = noData
        ? { status: 'no_data', source: error.source, response_detail: detail }
        : { status: 'failed', error: error.kind || 'section_failed', error_detail: detail };
    }
    const received = Object.keys(EXPRESSION_UNITS).filter((key) => expressionPanelComplete(result[key])).length;
    result.status = received === 2 ? 'complete' : received ? 'partial' : 'failed';
    await save();
  }
}

export async function saveJson(filename, value) {
  await mkdir(path.dirname(filename), { recursive: true });
  const temporary = filename + '.tmp';
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(temporary, filename);
}

export async function readExisting(filename) {
  try {
    return JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function runGenes({
  client,
  inputs,
  sections = ['basic'],
  directory,
  resume = false,
  maxPages = 20,
  writeSummary = true,
}) {
  if (!Array.isArray(inputs) || !inputs.length) throw new Error('No gene inputs');
  sections = sections.map((section) => String(section).trim());
  if (!sections.length || sections.some((section) => !SECTIONS.includes(section)))
    throw new Error('Unknown gene section');
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 1000)
    throw new Error('Specify max-pages from 1 to 1000');
  sections = [...new Set(['basic', ...sections])];
  const signature = createHash('sha256')
    .update(JSON.stringify({ inputs, sections, origin: client.origin }))
    .digest('hex');
  const filename = path.join(directory, 'genes.json');
  let state = await readExisting(filename);
  if (resume && !state) throw new Error('No genes.json to resume; use the original output directory');
  if (state && !resume) throw new Error('Output already exists; use --resume or a new directory');
  if (
    state &&
    (state.signature !== signature || state.schema_version !== 1 || state.operation !== 'genes')
  )
    throw new Error('Resume input, sections or site changed; use a new output directory');
  state ||= {
    schema_version: 1,
    operation: 'genes',
    origin: client.origin,
    signature,
    sections,
    created_at: new Date().toISOString(),
    entries: inputs.map((input) => ({ ...input, status: 'pending', sections: {} })),
  };
  const save = async () => {
    state.updated_at = new Date().toISOString();
    await saveJson(filename, state);
  };
  await save();
  const complete = (entry) => sections.every((section) => sectionComplete(section, entry.sections[section]));
  for (const entry of state.entries) {
    if (
      ['not_found', 'needs_input'].includes(entry.status) ||
      (entry.status === 'complete' && complete(entry))
    ) continue;
    const duplicate = state.entries.find(
      (other) =>
        other.input_index < entry.input_index &&
        other.input === entry.input &&
        other.species === entry.species &&
        other.status === 'complete' &&
        complete(other),
    );
    if (duplicate) {
      Object.assign(entry, structuredClone(duplicate), {
        input_index: entry.input_index,
        reused_from: duplicate.input_index,
      });
      delete entry.error;
      delete entry.error_detail;
      await save();
      continue;
    }
    try {
      if (/^\d+$/.test(entry.input)) {
        const response =
          entry.sections.basic?.status === 'complete'
            ? entry.sections.basic
            : await client.request('GET', '/api/v1/gene/' + entry.input);
        if (
          String(response.data?.id) !== entry.input ||
          String(response.data?.species) !== entry.species
        ) {
          entry.resolution = {
            status: 'needs_input',
            reason: 'exact_id_or_species_mismatch',
            observed: {
              id: response.data?.id ?? null,
              name: response.data?.name ?? null,
              species: response.data?.species ?? null,
            },
            source: response.source,
          };
        } else {
          entry.sections.basic = { status: 'complete', ...response };
          entry.resolution = { status: 'resolved', gene: response.data, matched_by: 'id' };
        }
      } else {
        entry.search = await collectPages(
          client,
          '/api/v1/search',
          {
            type: 'gene',
            keyword: entry.input,
            filters: [{ field: 'taxonomy_id', value: entry.species }],
          },
          {
            maxPages,
            prior: entry.search,
            save: async (result) => {
              entry.search = result;
              await save();
            },
          },
        );
        entry.resolution = resolveGene(
          entry.search.rows,
          entry.input,
          entry.species,
          entry.search.status === 'complete',
        );
      }
      entry.status = entry.resolution.status;
      if (entry.status !== 'resolved') {
        delete entry.error;
        delete entry.error_detail;
        await save();
        continue;
      }
      const id = String(entry.resolution.gene.id);
      if (!/^\d+$/.test(id)) throw new Error('Invalid gene id');
      entry.source_url = client.origin + '/gene/' + id;
      const previousBasic = entry.sections.basic;
      if (previousBasic?.status !== 'complete') {
        const response = await client.request('GET', '/api/v1/gene/' + id);
        if (String(response.data?.id) !== id || String(response.data?.species) !== entry.species)
          throw new Error('Gene identity changed');
        entry.sections.basic = { status: 'complete', ...response };
        await save();
      }
      for (const section of sections.filter((section) => section !== 'basic')) {
        if (sectionComplete(section, entry.sections[section])) continue;
        if (['diseases', 'drugs'].includes(section) && entry.species !== '9606') {
          entry.sections[section] = {
            status: 'not_applicable',
            reason: 'Website exposes this section for human genes only',
          };
          await save();
          continue;
        }
        try {
          const endpoint = '/api/v1/gene/' + id + '/' + section;
          if (LISTS.has(section)) {
            entry.sections[section] = await collectPages(
              client,
              endpoint,
              { filters: [] },
              {
                maxPages,
                prior: entry.sections[section]?.pages ? entry.sections[section] : undefined,
                save: async (result) => {
                  entry.sections[section] = result;
                  await save();
                },
              },
            );
          } else if (section === 'expression') {
            const previous = entry.sections.expression;
            const expression = {
              status: 'partial',
              cell: previous?.cell,
              tissue: previous?.tissue,
              units: EXPRESSION_UNITS,
            };
            entry.sections.expression = expression;
            await fetchExpression(client, endpoint, expression, save);
          } else {
            const response = section === 'transcripts'
              ? await readTranscripts(client, id)
              : await client.request('GET', endpoint);
            if (
              section === 'homologys' &&
              (!response.data || typeof response.data !== 'object' || Array.isArray(response.data))
            )
              throw new ApiError('homologys_schema_changed', null, response.source);
            entry.sections[section] = {
              status: 'complete',
              ...response,
            };
          }
        } catch (error) {
          entry.sections[section] = {
            status: 'failed',
            error: error.kind || 'section_failed',
            error_detail: errorDetail(error, `gene_section:${section}`),
          };
        }
        await save();
      }
      entry.status = complete(entry) ? 'complete' : 'partial';
      delete entry.error;
      delete entry.error_detail;
    } catch (error) {
      entry.status = 'failed';
      entry.error = error.kind || 'gene_fetch_failed';
      entry.error_detail = errorDetail(error, 'gene_fetch');
    }
    await save();
  }
  for (const entry of state.entries) {
    if (entry.sections.basic?.status === 'complete')
      entry.cytoband = checkGeneCytoband(entry.sections.basic);
  }
  state.status = state.entries.every((entry) => entry.status === 'complete')
    ? 'complete'
    : 'partial';
  await save();
  if (!writeSummary) return state;
  const sectionIssue = (key, value) => {
    if (key === 'expression') {
      const failedPanels = Object.keys(EXPRESSION_UNITS)
        .filter((kind) => value[kind]?.status === 'failed')
        .map((kind) => `${kind}=${value[kind].error || value[kind].status}`);
      return failedPanels.length ? `expression:${failedPanels.join(',')}` : `expression:${value.status}`;
    }
    return `${key}:${value.error || value.reason || value.status}`;
  };
  const summary = state.entries.map((entry) => ({
    input_index: entry.input_index,
    input: entry.input,
    species: entry.species,
    status: entry.status,
    gene_id: entry.resolution?.gene?.id,
    symbol: entry.resolution?.gene?.name,
    full_name: entry.sections.basic?.data?.full_name,
    description: entry.sections.basic?.data?.description,
    models_fetched: entry.sections.models?.rows?.length,
    models_total: entry.sections.models?.total,
    diseases_fetched: entry.sections.diseases?.rows?.length,
    diseases_total: entry.sections.diseases?.total,
    source_url: entry.source_url,
    issue:
      entry.error ||
      entry.search?.error ||
      (entry.status === 'needs_input'
        ? entry.resolution?.reason || 'ambiguous_or_fuzzy_match'
        : entry.status === 'not_found'
          ? 'not_found'
          : '') ||
      Object.entries(entry.sections)
        .filter(([, value]) => !['complete', 'not_applicable'].includes(value.status))
        .map(([key, value]) => sectionIssue(key, value))
        .join('; '),
    cytoband_status: entry.cytoband?.status,
    cytoband_reason: entry.cytoband?.reason,
    cytobands: entry.cytoband?.bands.join('|'),
    cytoband_assembly: entry.cytoband?.assembly,
    cytoband_chromosome: entry.cytoband?.chromosome,
    cytoband_start: entry.cytoband?.start,
    cytoband_end: entry.cytoband?.end,
    cytoband_coordinate_source: entry.cytoband?.coordinate_source,
    cytoband_reference: entry.cytoband?.reference?.url,
    cytoband_method: entry.cytoband?.method,
  }));
  await writeFile(
    path.join(directory, 'genes.csv'),
    toCsv(summary, [
      'input_index',
      'input',
      'species',
      'status',
      'gene_id',
      'symbol',
      'full_name',
      'description',
      'models_fetched',
      'models_total',
      'diseases_fetched',
      'diseases_total',
      'source_url',
      'issue',
      'cytoband_status',
      'cytoband_reason',
      'cytobands',
      'cytoband_assembly',
      'cytoband_chromosome',
      'cytoband_start',
      'cytoband_end',
      'cytoband_coordinate_source',
      'cytoband_reference',
      'cytoband_method',
    ]),
    { mode: 0o600 },
  );
  return state;
}
