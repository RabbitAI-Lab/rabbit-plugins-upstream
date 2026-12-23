// Flattens saved helper JSON into one-row-per-record CSV tables. Pure local file work.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { toCsv } from './local-data.mjs';
import { aavWtReference } from './aav.mjs';
import { asoCoordinateBounds } from './api.mjs';

const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

function merge(context, record) {
  const row = { ...context };
  for (const [key, value] of Object.entries(isRecord(record) ? record : { value: record }))
    row[Object.hasOwn(context, key) ? `row_${key}` : key] = value;
  return row;
}

function pageContext(page) {
  return {
    page: page?.source?.parameters?.number ?? page?.source?.parameters?.page ?? null,
    retrieved_at: page?.source?.retrieved_at ?? null,
    request_url: page?.source?.url ?? null,
  };
}

/** Rows of a collectPages() result, each tagged with the page request it came from. */
export function pagedRows(list, context = {}) {
  if (!Array.isArray(list?.pages)) return [];
  return list.pages.flatMap((page) =>
    (Array.isArray(page?.data?.data) ? page.data.data : []).map((record) =>
      merge({ ...context, ...pageContext(page) }, record),
    ),
  );
}

function responseRows(response, records, context = {}) {
  return (Array.isArray(records) ? records : []).map((record) =>
    merge(
      {
        ...context,
        retrieved_at: response?.source?.retrieved_at ?? null,
        request_url: response?.source?.url ?? null,
      },
      record,
    ),
  );
}

async function writeTables(directory, tables, { removeEmpty = false } = {}) {
  const folder = path.join(directory, 'tables');
  if (Object.values(tables).some((rows) => rows.length)) await mkdir(folder, { recursive: true });
  const written = {};
  for (const [name, rows] of Object.entries(tables)) {
    const filename = path.join(folder, `${name}.csv`);
    if (!rows.length) {
      if (removeEmpty) await rm(filename, { force: true });
      continue;
    }
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    await writeFile(filename, toCsv(rows, columns), { mode: 0o600 });
    written[name] = { file: filename, rows: rows.length };
  }
  return written;
}

export async function writeStoreSearchTables(state, directory) {
  const rows = pagedRows(state.results, { keyword: state.keyword, species_filter: state.species }).map(
    ({ keyword, species_filter, page, retrieved_at, request_url, id, name, type, product_url,
      strain, strain_name, modify, status, gene_id, disease, apply_label, verified }) => ({
      keyword, species_filter, page, id, name, type, product_url, strain, strain_name, modify,
      status, gene_id, disease, apply_label, verified, retrieved_at, request_url,
    }),
  );
  return writeTables(directory, { 'store-search': rows }, { removeEmpty: true });
}

export async function writeGeneTables(state, directory, { includeBasic = false, removeEmpty = false } = {}) {
  const tables = { basic: [] };
  const add = (name, rows) => (tables[name] ??= []).push(...rows);
  for (const entry of state.entries ?? []) {
    const gene = entry.resolution?.gene;
    const context = {
      input_index: entry.input_index,
      input: entry.input,
      species: entry.species,
      query_gene_id: gene?.id ?? null,
      query_gene_symbol: gene?.name ?? null,
    };
    const sections = entry.sections ?? {};
    if (includeBasic && sections.basic?.status === 'complete')
      add('basic', responseRows(sections.basic, [sections.basic.data], context));
    for (const name of ['models', 'diseases', 'drugs', 'references', 'protein-interaction'])
      add(name, pagedRows(sections[name], context));
    const transcripts = sections.transcripts;
    if (transcripts?.status === 'complete')
      add('transcripts', responseRows(transcripts, transcripts.data?.data, context));
    const homologys = sections.homologys;
    if (homologys?.status === 'complete' && isRecord(homologys.data))
      add(
        'homologys',
        Object.entries(homologys.data).flatMap(([taxonomy, value]) => {
          const items = (Array.isArray(value) ? value : [value]).filter(
            (item) => item !== null && item !== undefined,
          );
          return responseRows(homologys, items, {
            ...context,
            homolog_taxonomy_id: taxonomy,
          });
        }),
      );
    const expression = sections.expression;
    if (expression)
      for (const kind of ['tissue', 'cell'])
        add(
          `expression-${kind}`,
          responseRows(expression[kind], expression[kind]?.data?.data, {
            ...context,
            unit: expression.units?.[kind] ?? null,
          }),
        );
  }
  return writeTables(directory, tables, { removeEmpty });
}

export async function writeAavTables(state, directory, options) {
  const rows = [];
  const collect = (taskId, response, fallbackSerotype) => {
    const group = response?.data?.result?.[0];
    if (!Array.isArray(group?.data) || !group.data.length) return;
    const serotype = String(
      response?.data?.arguments?.inputs?.[0]?.serotype ?? fallbackSerotype ?? '',
    ).toLowerCase();
    const reference = aavWtReference(serotype);
    rows.push(
      ...responseRows(response, group.data, {
        task_id: taskId ?? null,
        serotype: serotype || null,
        wt_reference_score: reference?.score ?? null,
        create_date: group.create_date ?? null,
      }),
    );
  };
  if (Array.isArray(state?.tasks)) {
    for (const task of state.tasks) {
      if (task.status !== 'complete') continue;
      collect(task.id, task.response, task.payload?.inputs?.[0]?.serotype);
    }
  } else if (state?.status === 'complete' && state?.response) {
    collect(state.id, state.response);
  }
  if (!rows.length) {
    if (options?.removeEmpty) await rm(path.join(directory, 'tables', 'aav-scores.csv'), { force: true });
    return undefined;
  }
  return writeTables(directory, { 'aav-scores': rows }, options);
}

export async function writeTranscriptExonTables(state, directory, options) {
  const response = state?.response;
  const data = response?.data;
  if (!isRecord(data) || !Array.isArray(data.transcripts)) return undefined;
  const transcriptRows = [];
  const exonRows = [];
  const defaultTx = data.transcript_id ?? null;
  for (const group of data.transcripts) {
    const chromosome = group?.chromosome ?? null;
    for (const tx of Array.isArray(group?.data) ? group.data : []) {
      const rawExons = Array.isArray(tx?.exons) ? tx.exons : [];
      // 负链基因的原始 exons 可能按基因组顺序倒排，按基因相对起点升序排列与转录方向 5'->3' 一致。
      const exons = rawExons.every(
        (pair) => Array.isArray(pair) && Number.isSafeInteger(pair[0]) && Number.isSafeInteger(pair[1]),
      )
        ? [...rawExons].sort((a, b) => a[0] - b[0])
        : rawExons;
      const cds = Array.isArray(tx?.cds) ? tx.cds : [];
      const asoBounds = asoCoordinateBounds(exons);
      transcriptRows.push({
        gene_id: data.id ?? state.id ?? null,
        gene_symbol: data.name ?? null,
        species: data.species ?? null,
        strand: data.strand ?? null,
        gene_length: data.length ?? null,
        chromosome,
        transcript_id: tx?.id ?? null,
        transcript_name: tx?.name ?? null,
        protein_id: tx?.protein_id ?? null,
        ensembl_id: tx?.ensembl_id ?? null,
        tag: isRecord(tx?.tag) ? tx.tag.name ?? tx.tag.type ?? null : (tx?.tag ?? null),
        exon_count: exons.length,
        cds_count: cds.length,
        aso_coord_min: asoBounds?.min ?? null,
        aso_coord_max: asoBounds?.max ?? null,
        is_default: tx?.id !== undefined && tx.id === defaultTx,
        retrieved_at: response?.source?.retrieved_at ?? null,
        request_url: response?.source?.url ?? null,
      });
      exons.forEach((pair, index) => {
        const start = Array.isArray(pair) ? pair[0] : null;
        const end = Array.isArray(pair) ? pair[1] : null;
        exonRows.push({
          gene_id: data.id ?? state.id ?? null,
          gene_symbol: data.name ?? null,
          chromosome,
          transcript_id: tx?.id ?? null,
          exon_number: index + 1,
          exon_count: exons.length,
          exon_start: start,
          exon_end: end,
          exon_length:
            Number.isSafeInteger(start) && Number.isSafeInteger(end) && end >= start
              ? end - start + 1
              : null,
          cds_count: cds.length,
        });
      });
    }
  }
  if (!transcriptRows.length && !exonRows.length) return undefined;
  return writeTables(
    directory,
    {
      transcripts: transcriptRows,
      'transcript-exons': exonRows,
    },
    options,
  );
}

export async function writeCatalogTables(state, command, directory, { includeBasic = false, removeEmpty = false } = {}) {
  const tables = {};
  const entries = state.entries ?? [];
  if (command === 'search') tables.search = pagedRows(state.results);
  if (command === 'catalog') tables.catalog = responseRows(state.results, state.results?.data?.data);
  for (const entry of entries) {
    const context = { query_id: entry.id, source_url: entry.source_url };
    for (const [section, value] of Object.entries(entry.sections ?? {})) {
      const name = `${command}-${section}`;
      tables[name] ??= [];
      if (name === 'models-phenotypes') continue;
      if (name === 'disease-basic' && entries.length === 1 && !includeBasic) continue;
      if (entry.sections.basic?.status !== 'complete') continue;
      if (Array.isArray(value?.pages)) tables[name].push(...pagedRows(value, context));
      else if (value?.status === 'complete' && isRecord(value.response?.data)) {
        const data = value.response.data;
        const records = Array.isArray(data.data) ? data.data : [data];
        tables[name].push(...responseRows(value.response, records, context));
      }
    }
  }
  return writeTables(directory, tables, { removeEmpty });
}
