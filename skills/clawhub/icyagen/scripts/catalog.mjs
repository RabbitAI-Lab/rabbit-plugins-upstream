import { createHash } from 'node:crypto';
import path from 'node:path';
import { collectPages, errorDetail } from './api.mjs';
import { readExisting, saveJson } from './genes.mjs';
import { writeCatalogTables } from './tables.mjs';

const SEARCH = ['gene', 'disease', 'model', 'mutation', 'variant', 'article'];
const SORT_KEYS = {
  model: ['related_reference_number', 'related_gene_name'],
  variant: [
    'related_gene',
    'related_transcript',
    'mutation_transcript',
    'mutation_protein',
    'frequency',
    'related_diseases',
    'related_reference',
    'clinical_significance',
  ],
};
const SECTIONS = {
  disease: ['basic', 'genes', 'models', 'drugs', 'representations', 'references'],
  models: ['basic', 'phenotypes', 'sperm-bank', 'references'],
};
const ID = /^[a-z0-9][a-z0-9_.-]{0,127}$/i;

export async function runCatalog({ client, command, options, input, directory }) {
  const maxPages = Number(options['max-pages'] ?? 20);
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 1000)
    throw new Error('Specify max-pages from 1 to 1000');
  const filters = options.filters === undefined ? [] : JSON.parse(options.filters);
  if (
    !Array.isArray(filters) ||
    filters.some(
      (row) =>
        !/^[a-z][a-z0-9_]*$/i.test(row?.field ?? '') ||
        typeof row.value !== 'string' ||
        !row.value.trim(),
    )
  )
    throw new Error(
      'Expected filters as [{"field":"…","value":"…"}] confirmed for the chosen catalog',
    );
  const keyword = options.keyword?.trim() ?? '';
  const { id, type } = options;
  const sortKey = options['sort-key']?.trim();
  const sortValue = options['sort-value']?.trim();
  if ((sortKey && !sortValue) || (!sortKey && sortValue))
    throw new Error('Specify both --sort-key and --sort-value together');
  if (sortKey) {
    if (command !== 'search' || !Object.hasOwn(SORT_KEYS, type))
      throw new Error('Sorting is supported for search types model and variant only');
    if (!SORT_KEYS[type].includes(sortKey) || !['asc', 'desc'].includes(sortValue))
      throw new Error(
        `Supported --sort-key for ${type}: ${SORT_KEYS[type].join(', ')} (with --sort-value asc|desc)`,
      );
  }
  if (command === 'article' && options.sections !== undefined)
    throw new Error('article does not support --sections');
  const requestedSections =
    options.sections?.split(',').map((value) => value.trim()) ?? SECTIONS[command];
  const ids = input ?? (id === undefined ? [] : [id]);
  if (command === 'search' && !SEARCH.includes(type))
    throw new Error('Search type must be gene, disease, model, mutation, variant or article');
  if (command === 'search' && type === 'variant') {
    if (!filters.length)
      throw new Error(
        'Search type variant requires non-empty --filters (e.g. [{"field":"gene","value":"7157"}])',
      );
    if (filters.some((row) => row.field === 'gene' && !/^\d+$/.test(row.value.trim())))
      throw new Error('Variant filter field "gene" requires a numeric gene ID');
  }
  if (command === 'article' || Object.hasOwn(SECTIONS, command)) {
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((value) => typeof value !== 'string' || !ID.test(value))
    )
      throw new Error('Provide --id or a JSON array of verified identifiers using --input');
    if (
      Object.hasOwn(SECTIONS, command) &&
      (!requestedSections.length ||
        requestedSections.some((value) => !SECTIONS[command].includes(value)))
    )
      throw new Error(`Supported sections: ${SECTIONS[command].join(',')}`);
  }
  const sections = Object.hasOwn(SECTIONS, command)
    ? [...new Set(['basic', ...requestedSections])]
    : requestedSections;

  const origin = client.origin;
  const sign = (sections) =>
    createHash('sha256')
      .update(
        JSON.stringify({
          origin,
          command,
          type,
          keyword,
          filters,
          ids,
          sections,
          ...(sortKey ? { sort: { key: sortKey, value: sortValue } } : {}),
        }),
      )
      .digest('hex');
  const signature = sign(sections);
  const filename = path.join(directory, `${command}.json`);
  const prior = await readExisting(filename);
  if (options.resume && !prior)
    throw new Error(`No ${command}.json to resume; use the original output directory`);
  if (prior && (!options.resume ||
    (prior.signature !== signature && prior.signature !== sign(requestedSections))))
    throw new Error('Use --resume with the original catalog inputs or use a new output directory');
  const state = prior ?? { schema_version: 1, command, origin, signature };
  state.signature = signature;
  const save = () => saveJson(filename, state);

  if (command === 'search') {
    const route =
      type === 'article'
        ? '/api/v1/textbooks'
        : type === 'variant'
          ? '/api/v1/search/mutations'
          : '/api/v1/search';
    state.results = await collectPages(
      client,
      route,
      {
        keyword,
        filters,
        ...(type === 'article' || type === 'variant' ? {} : { type }),
        ...(sortKey ? { sort_key: sortKey, sort_value: sortValue } : {}),
      },
      {
        maxPages,
        prior: state.results,
        save: async (result) => {
          state.results = result;
          state.status = result.status;
          await save();
        },
      },
    );
    state.status = state.results.status;
  } else if (command === 'skills') {
    if (state.status !== 'complete') {
      const response = await client.request('POST', '/api/v1/agent/skills/list', {});
      if (!Array.isArray(response.data)) throw new Error('Unexpected skill card list response');
      state.results = response;
      state.status = 'complete';
    }
  } else if (command === 'catalog') {
    if (state.status !== 'complete') {
      const response = await client.request('GET', '/api/v1/tools');
      if (!response.data || !Array.isArray(response.data.data))
        throw new Error('Unexpected tools catalog response');
      state.results = response;
      state.status = 'complete';
    }
  } else {
    const sectionComplete = (value) =>
      value?.status === 'complete' || value?.status === 'not_applicable';
    state.entries ??= [...new Set(ids)].map((value) => ({ id: value, sections: {} }));
    for (const entry of state.entries) {
      const kind = command === 'article' ? 'textbooks' : command === 'models' ? 'model' : command;
      const route = `/api/v1/${kind}/${entry.id}`;
      const page = `${origin}/${command === 'article' ? 'learn' : kind}/${entry.id}`;
      const matchesBasic = (data) => command === 'article'
        ? data?.slug === entry.id && typeof data.content === 'string' && Boolean(data.content.trim())
        : String(data?.id) === entry.id &&
          (command !== 'models' || (typeof data.type === 'string' && Boolean(data.type.trim())));
      entry.source_url = page;
      if (command === 'models' &&
        (entry.sections.basic?.status !== 'complete' || !matchesBasic(entry.sections.basic.response?.data))) {
        for (const section of ['phenotypes', 'sperm-bank']) {
          if (entry.sections[section])
            entry.sections[section] = { status: 'partial', error: 'model_identity_unverified' };
        }
      }
      for (const section of sections ?? ['basic']) {
        const old = entry.sections[section];
        if (section !== 'basic' && entry.sections.basic?.status !== 'complete') break;
        // 网站前台按 basic.type === 'mice-bank' 互斥渲染精子库与表型板块，
        // 避免对商品鼠请求 sperm-bank 拉回无关基因的精子库记录。
        if (command === 'models' && (section === 'sperm-bank' || section === 'phenotypes')) {
          const isSpermBank = entry.sections.basic.response.data.type === 'mice-bank';
          if (section === 'sperm-bank' && !isSpermBank) {
            entry.sections[section] = {
              status: 'not_applicable',
              reason: 'Website exposes sperm-bank only for mice-bank models',
            };
            await save();
            continue;
          }
          if (section === 'phenotypes' && isSpermBank) {
            entry.sections[section] = {
              status: 'not_applicable',
              reason: 'Website exposes sperm-bank instead of phenotypes for mice-bank models',
            };
            await save();
            continue;
          }
        }
        if (old?.status === 'complete' &&
          (section !== 'basic' || matchesBasic(old.response?.data))) continue;
        const endpoint = section === 'basic' ? route : `${route}/${section}`;
        try {
          if (!['basic', 'phenotypes', 'sperm-bank'].includes(section)) {
            entry.sections[section] = await collectPages(
              client,
              endpoint,
              { filters: [] },
              {
                maxPages,
                prior: old?.pages ? old : undefined,
                save: async (result) => {
                  entry.sections[section] = result;
                  await save();
                },
              },
            );
          } else {
            const response = await client.request('GET', endpoint);
            if (!response.data || typeof response.data !== 'object' || Array.isArray(response.data))
              throw new Error('Unexpected catalog detail response');
            if (section === 'basic' && !matchesBasic(response.data))
              throw new Error('Catalog identity or article content mismatched');
            entry.sections[section] = { status: 'complete', response };
          }
        } catch (error) {
          entry.sections[section] = {
            status: 'failed',
            error: error.kind || 'section_failed',
            error_detail: errorDetail(error, `catalog_section:${section}`),
          };
        }
        await save();
      }
      entry.status = entry.sections.basic?.status === 'complete' &&
        (sections ?? ['basic']).every((s) => sectionComplete(entry.sections[s]))
        ? 'complete'
        : 'partial';
    }
    state.status = state.entries.every((entry) => entry.status === 'complete')
      ? 'complete'
      : 'partial';
  }
  await save();
  // Article bodies stay in JSON as HTML; tabulating them would only duplicate the text.
  const tables = options.tables === 'none' || ['article', 'skills'].includes(command)
    ? undefined
    : await writeCatalogTables(state, command, directory, {
        includeBasic: options.tables === 'extended',
        removeEmpty: Boolean(prior),
      });
  return { status: state.status, filename, ...(tables ? { tables } : {}) };
}
