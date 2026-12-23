#!/usr/bin/env node
import { readFile, mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { ApiError, createClient, errorDetail, readTranscripts, readTranscriptStructure } from './api.mjs';
import { runGenes, saveJson } from './genes.mjs';
import { parseGeneInput } from './local-data.mjs';
import { assessTaskResult, prepareTasks, runTasks, TOOLS, enablePathogenicitySplicing } from './tasks.mjs';
import { resolveVariants } from './variants.mjs';
import { runCatalog } from './catalog.mjs';
import { runStore, storeSite } from './store.mjs';
import { downloadAssets, downloadGenbank } from './assets.mjs';
import { inspectAlignmentMarkers } from './alignment.mjs';
import { aavWtReference } from './aav.mjs';
import { writeAavTables, writeGeneTables, writeTranscriptExonTables } from './tables.mjs';

async function skillVersion() {
  const text = await readFile(new URL('../SKILL.md', import.meta.url), 'utf8');
  return /^\s+version:\s*'?([^'\s]+)'?\s*$/m.exec(text)?.[1] ?? 'unknown';
}

function checkMutationDetails(requestedIds, rows) {
  const missing = new Set(requestedIds);
  let unverifiedRows = 0;
  for (const row of rows) {
    if (!missing.delete(String(row?.clinvar_id ?? ''))) unverifiedRows++;
  }
  return {
    requested_ids: requestedIds,
    missing_ids: [...missing],
    unverified_row_count: unverifiedRows,
  };
}

const examples = {
  genes: [
    '--gene TP53 --species human --sections basic,models --out results',
    '--input genes.csv --species human --sections basic,models --out results',
  ],
  search: [
    '--type model --keyword Trp53 --out results',
    '--type variant --filters \'[{"field":"gene","value":"7157"}]\' --out variant-search',
  ],
  catalog: ['--out tools-catalog'],
  disease: ['--id DISEASE_ID --out details'],
  models: ['--id MODEL_ID --sections basic,phenotypes,references --out details'],
  article: ['--id ARTICLE_SLUG --out guide'],
  model: ['--id C001640 --out model-info'],
  'store-search': [
    '--keyword IBD --species mouse --out store-matches',
    '--site en --keyword IBD --species mouse --out store-matches-en',
  ],
  'store-product': [
    '--id C001230 --out store-detail',
    '--site kr --id C001230 --out store-detail-kr',
    '--input product-ids.json --out store-details',
  ],
  transcripts: ['--id GENE_ID --mode tool --out exons'],
  sequence: ['--id GENE_ID --transcript TRANSCRIPT_ID --type CDS --out sequence'],
  genbank: ['--id GENE_ID --transcript TRANSCRIPT_ID --type mRNA --out genbank'],
  mutations: [
    '--id GENE_ID --transcript TRANSCRIPT_ID --type transcript --out mutations',
    '--id GENE_ID --transcript TRANSCRIPT_ID --mutation-id CLINVAR_ID --out mutation-info',
  ],
  resolve: ['--input variants.json --species human --out parsed'],
  plan: ['--tool rna-splicer --input parsed/resolved-inputs.json'],
  tools: [
    '--tool rna-splicer --input parsed/resolved-inputs.json --out results',
    '--tool sequence-alignment --input alignment.json --out alignment',
    '--tool aav-viability --input aav.json --out aav',
  ],
  result: ['--tool rna-splicer --task-id TASK_ID --out recovered'],
  'enable-splicing': ['--task-id TASK_ID --out splicing-enabled'],
  skills: ['--out cards'],
  assets: ['--input public-file-urls.json --out files'],
};

function usageExamples(command) {
  const commands = command ? [command] : Object.keys(examples);
  return commands.flatMap((name) => examples[name].map((args) =>
    `  node scripts/icyagen.mjs ${name} ${args}`)).join('\n');
}

const help = `iCyagen CLI (Node.js 22+)
  node scripts/icyagen.mjs --version
  node scripts/icyagen.mjs COMMAND --help
${usageExamples()}
Options: --site cn|en (default cn; store-search/store-product also accept jp|kr), --resume, --max-pages 20, --wait-seconds 60
Gene input: --gene SYMBOL_OR_ID[,MORE], or --input txt (one per line), csv/tsv (gene,species), json.
genes/search/catalog/disease/models/transcripts/store-search: --tables default|none|extended (default: default).
  none saves the JSON result only. extended also writes the gene or single-disease basic table.
  --out sets the local result directory.
Variant-based tools require resolved input; alignment accepts custom or database sequences; aav-viability accepts custom sequences. See references/tools.md.
Exit 0: complete; 2: partial / needs input / still running; 1: invocation error.
`;

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || ['--help', '-h', 'help'].includes(command)) {
    console.log(help);
    return;
  }
  if (['--version', '-v', 'version'].includes(command)) {
    console.log(await skillVersion());
    return;
  }
  const commandOptions = {
    genes: ['input', 'gene', 'species', 'sections', 'out', 'site', 'max-pages', 'resume', 'tables'],
    search: ['type', 'keyword', 'filters', 'sort-key', 'sort-value', 'out', 'site', 'max-pages', 'resume', 'tables'],
    catalog: ['out', 'site', 'resume', 'tables'],
    disease: ['id', 'input', 'sections', 'out', 'site', 'max-pages', 'resume', 'tables'],
    models: ['id', 'input', 'sections', 'out', 'site', 'max-pages', 'resume', 'tables'],
    article: ['id', 'input', 'out', 'site', 'resume'],
    skills: ['out', 'site', 'resume'],
    assets: ['input', 'out'],
    model: ['id', 'out', 'site'],
    'store-search': ['keyword', 'species', 'out', 'site', 'max-pages', 'resume', 'tables'],
    'store-product': ['id', 'input', 'out', 'site'],
    transcripts: ['id', 'mode', 'out', 'site', 'tables'],
    sequence: ['id', 'transcript', 'type', 'out', 'site'],
    genbank: ['id', 'transcript', 'type', 'out', 'site'],
    mutations: ['id', 'transcript', 'type', 'mutation-id', 'out', 'site'],
    resolve: ['input', 'species', 'out', 'site', 'max-pages'],
    plan: ['tool', 'input', 'site'],
    tools: ['tool', 'input', 'out', 'site', 'wait-seconds', 'resume'],
    result: ['tool', 'task-id', 'out', 'site'],
    'enable-splicing': ['task-id', 'out', 'site', 'resume'],
  };
  if (!Object.hasOwn(commandOptions, command)) throw new Error('Unknown command');
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    const values = {
      site: command.startsWith('store-') ? ' cn|en|jp|kr' : ' cn|en',
      tables: ' default|none|extended',
      ...(command === 'store-search' ? { species: ' all|mouse|rat' } : {}),
    };
    const options = commandOptions[command].map((key) => `--${key}${values[key] ?? ''}`);
    console.log(`iCyagen ${command}\n${usageExamples(command)}\nAccepted options: ${options.join(', ')}`);
    return;
  }
  const options = {};
  const allowed = new Set(commandOptions[command]);
  for (let index = 0; index < args.length; index++) {
    const key = args[index].replace(/^--/, '');
    if (!args[index].startsWith('--') || !allowed.has(key) || Object.hasOwn(options, key))
      throw new Error(`Invalid, unsupported or duplicate option: ${args[index]}`);
    if (key === 'resume') options[key] = true;
    else {
      const value = args[++index];
      if (!value || value.startsWith('--')) throw new Error('Missing option value');
      options[key] = value;
    }
  }
  const tableMode = options.tables ?? 'default';
  if (!['default', 'none', 'extended'].includes(tableMode))
    throw new Error('Specify --tables default, none or extended');
  const transcriptLookup = command === 'sequence' || command === 'mutations';
  const catalogLookup = ['search', 'catalog', 'disease', 'models', 'article', 'skills', 'assets'].includes(
    command,
  );
  const storeLookup = command === 'store-search' || command === 'store-product';
  if (storeLookup) storeSite(options.site);
  if (command === 'genes' && options.gene !== undefined && options.input)
    throw new Error('Use either --gene or --input');
  if (
    ['genes', 'tools', 'plan', 'resolve', 'assets'].includes(command) &&
    !options.input &&
    !(command === 'genes' && options.gene)
  )
    throw new Error('Specify --input');
  const text = options.input ? await readFile(options.input, 'utf8') : null;
  const client = storeLookup ? null : createClient({ site: options.site });
  if (command === 'plan') {
    console.log(JSON.stringify(prepareTasks(JSON.parse(text), options.tool), null, 2));
    return;
  }
  if (!options.out) throw new Error('Specify a new --out directory');
  const directory = path.resolve(options.out);
  await mkdir(directory, { recursive: true });
  const lockPath = path.join(directory, '.icyagen-lock');
  const lock = await open(lockPath, 'wx', 0o600);
  try {
    await lock.writeFile(
      JSON.stringify({ pid: process.pid, started_at: new Date().toISOString() }),
    );
    let state, tables;
    if (storeLookup) {
      const input = text === null ? undefined : JSON.parse(text);
      const result = await runStore({ command, options, input, directory });
      console.log(JSON.stringify(result, null, 2));
      if (result.status !== 'complete') process.exitCode = 2;
      return;
    }
    if (catalogLookup) {
      if (options.input && options.id) throw new Error('Use either --input or --id');
      const input = text === null ? undefined : JSON.parse(text);
      const result =
        command === 'assets'
          ? await downloadAssets(input, directory)
          : await runCatalog({ client, command, options, input, directory });
      console.log(JSON.stringify(result, null, 2));
      if (result.status !== 'complete') process.exitCode = 2;
      return;
    }
    if (command === 'genbank') {
      const result = await downloadGenbank({
        client,
        geneId: options.id,
        transcript: options.transcript,
        type: options.type,
        directory,
      });
      console.log(JSON.stringify(result, null, 2));
      if (result.status !== 'complete') process.exitCode = 2;
      return;
    }
    if (command === 'enable-splicing') {
      const result = await enablePathogenicitySplicing({
        client,
        taskId: options['task-id'],
        directory,
        resume: options.resume,
      });
      console.log(JSON.stringify(result, null, 2));
      if (result.status !== 'complete') process.exitCode = 2;
      return;
    }
    if (command === 'transcripts') {
      const id = options.id;
      const mode = options.mode ?? 'tool';
      if (!/^\d+$/.test(id ?? '')) throw new Error('Specify a numeric gene --id');
      if (!['tool', 'all'].includes(mode)) throw new Error('Specify --mode tool or all');
      const filename = path.join(directory, `transcripts-${id}.json`);
      try {
        await readFile(filename);
        throw new Error('Result file already exists; use a new output directory');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      const response = await readTranscriptStructure(client, id, mode);
      state = {
        schema_version: 1,
        operation: 'transcripts',
        origin: client.origin,
        id,
        mode,
        response,
        status: 'complete',
      };
      if (tableMode !== 'none') tables = await writeTranscriptExonTables(state, directory);
      await saveJson(filename, state);
      console.log(JSON.stringify({ status: state.status, filename, ...(tables ? { tables } : {}) }, null, 2));
      return;
    }
    if (command === 'result' || command === 'model' || transcriptLookup) {
      const id = command === 'result' ? options['task-id'] : options.id;
      const validId =
        command === 'model'
          ? /^[a-z0-9][a-z0-9_.-]{0,127}$/i.test(id ?? '')
          : /^[a-zA-Z0-9_-]+$/.test(id ?? '');
      if (!id || !validId) throw new Error('Specify a valid --task-id or --id');
      if (command === 'result' && !TOOLS.includes(options.tool))
        throw new Error('Specify a supported --tool');
      const mutationInfoMode = command === 'mutations' && options['mutation-id'] !== undefined;
      const filename = path.join(
        directory,
        (mutationInfoMode ? 'mutations-info-' : command + '-') + id + '.json',
      );
      try {
        await readFile(filename);
        throw new Error('Result file already exists; use a new output directory');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      let response, transcriptLookupEvidence, mutationLookup;
      if (transcriptLookup) {
        const { transcript, type } = options;
        if (!/^\d+$/.test(id) || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(transcript ?? ''))
          throw new Error('Specify a numeric gene ID and exact transcript identifier');
        let mutationIds = null;
        if (mutationInfoMode) {
          if (type !== undefined) throw new Error('Do not combine --type with --mutation-id');
          mutationIds = options['mutation-id'].split(',').map((s) => s.trim());
          if (
            mutationIds.length > 50 ||
            mutationIds.some((mid) => !/^[1-9]\d*$/.test(mid)) ||
            new Set(mutationIds).size !== mutationIds.length
          )
            throw new Error('Specify 1 to 50 distinct numeric ClinVar IDs separated by commas');
        } else {
          const spelling =
            command === 'sequence'
              ? ['CDS', 'mRNA', 'protein', 'pre-mRNA']
              : ['transcript', 'protein'];
          if (!spelling.includes(type))
            throw new Error(`Specify ${command} type: ${spelling.join(', ')}`);
        }
        const transcripts = await readTranscripts(client, id);
        const transcriptIds = transcripts.data.data.map((row) => row.id);
        const exactMatch = transcriptIds.includes(transcript);
        transcriptLookupEvidence = {
          transcript_id: transcript,
          matched: exactMatch,
          source: transcripts.source,
          ...(exactMatch ? {} : { available_transcripts: transcriptIds }),
        };
        if (exactMatch) {
          response = command === 'sequence'
            ? await client.request('GET', '/api/v1/sequence', undefined, {
                gene_id: id,
                transcript_id: transcript,
                type,
              })
            : mutationInfoMode
              ? await client.request('POST', '/api/v1/mutations/info', {
                  gene_id: id,
                  transcript_id: transcript,
                  ids: mutationIds,
                })
              : await client.request('POST', '/api/v1/mutations', {
                  id,
                  transcript_id: transcript,
                  type,
                });
          if (
            command === 'sequence' &&
            (typeof response.data?.sequence !== 'string' || !response.data.sequence.length)
          )
            throw new Error('Sequence response missing sequence data');
          if (command === 'mutations' && !Array.isArray(response.data))
            throw new Error('Mutation response is not an array');
          if (mutationInfoMode) mutationLookup = checkMutationDetails(mutationIds, response.data);
        }
      } else {
        response = await client.request(
          'GET',
          '/api/v1/' + (command === 'result' ? options.tool : 'model') + '/' + id,
        );
      }
      if (command === 'model' && String(response.data?.id) !== id)
        throw new Error('Model identity missing or mismatched');
      state = {
        schema_version: 1,
        operation: mutationInfoMode ? 'mutations-info' : command,
        origin: client.origin,
        id,
        response,
        ...(transcriptLookupEvidence ? { transcript_lookup: transcriptLookupEvidence } : {}),
        ...(mutationLookup ? { mutation_lookup: mutationLookup } : {}),
        ...(command === 'result'
          ? assessTaskResult(response.data, undefined, options.tool)
          : { status: transcriptLookupEvidence?.matched === false ? 'needs_input'
              : mutationLookup && (mutationLookup.missing_ids.length || mutationLookup.unverified_row_count) ? 'partial'
              : 'complete' }),
      };
      if (
        command === 'result' &&
        options.tool === 'sequence-alignment' &&
        state.status === 'complete'
      )
        state.marker_check = inspectAlignmentMarkers(response.data.result);
      if (
        command === 'result' &&
        options.tool === 'aav-viability' &&
        state.status === 'complete'
      ) {
        state.wt_reference = aavWtReference(response.data.arguments?.inputs?.[0]?.serotype);
        tables = await writeAavTables(state, directory);
      }
      await saveJson(filename, state);
      console.log(JSON.stringify({
        status: state.status, filename, ...(tables ? { tables } : {}),
        ...(state.error ? { error: state.error } : {}),
        ...(state.error_message ? { error_message: state.error_message } : {}),
        ...(state.marker_check?.status === 'unavailable' ? { marker_check: state.marker_check } : {}),
      }, null, 2));
      if (state.status !== 'complete') process.exitCode = 2;
      return;
    } else if (command === 'resolve') {
      state = await resolveVariants({
        client,
        inputs: JSON.parse(text),
        directory,
        defaultSpecies: options.species,
        maxPages: Number(options['max-pages'] ?? 20),
      });
    } else if (command === 'genes') {
      const inputs =
        options.gene !== undefined
          ? parseGeneInput(JSON.stringify(options.gene.split(',')), 'json', options.species)
          : parseGeneInput(
              text,
              path.extname(options.input).slice(1).toLowerCase() || 'text',
              options.species,
            );
      state = await runGenes({
        client,
        inputs,
        sections: options.sections?.split(',').map((section) => section.trim()) || ['basic'],
        directory,
        resume: options.resume,
        maxPages: Number(options['max-pages'] ?? 20),
        writeSummary: tableMode !== 'none',
      });
      if (tableMode !== 'none') {
        tables = await writeGeneTables(state, directory, {
          includeBasic: tableMode === 'extended',
          removeEmpty: Boolean(options.resume),
        });
      }
    } else {
      const seconds = Number(options['wait-seconds'] || 60);
      if (!Number.isInteger(seconds) || seconds < 1 || seconds > 900)
        throw new Error('wait-seconds must be 1..900');
      state = await runTasks({
        client,
        document: JSON.parse(text),
        tool: options.tool,
        directory,
        resume: options.resume,
        waitMs: seconds * 1000,
      });
      if (options.tool === 'aav-viability')
        tables = await writeAavTables(state, directory, { removeEmpty: Boolean(options.resume) });
    }
    console.log(
      JSON.stringify(
        {
          status: state.status,
          directory,
          counts: (state.entries || state.tasks).reduce((counts, item) => {
            counts[item.status] = (counts[item.status] || 0) + 1;
            return counts;
          }, {}),
          ...(tables ? { tables } : {}),
        },
        null,
        2,
      ),
    );
    if (state.status !== 'complete') process.exitCode = 2;
  } catch (error) {
    if (error instanceof ApiError) {
      try {
        const filename = path.join(directory, 'request-error.json');
        const diagnostic = await open(filename, 'wx', 0o600);
        try {
          await diagnostic.writeFile(JSON.stringify({
            schema_version: 1, operation: command, status: 'failed', error_detail: errorDetail(error, command),
          }, null, 2) + '\n');
          error.diagnosticFile = filename;
        } finally {
          await diagnostic.close();
        }
      } catch {
        // Preserve the request error if the output cannot store another diagnostic.
      }
    }
    throw error;
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

main().catch((error) => {
  console.error(
    error.code === 'EEXIST'
      ? 'Output locked. Check the recorded process before removing a stale .icyagen-lock.'
      : error.message,
  );
  if (error.diagnosticFile) console.error(`Request diagnostic: ${error.diagnosticFile}`);
  process.exitCode = 1;
});
