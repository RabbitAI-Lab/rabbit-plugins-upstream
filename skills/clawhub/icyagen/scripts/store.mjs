import path from 'node:path';
import { ApiError, collectPages, errorDetail, readErrorEnvelope, responseError } from './api.mjs';
import { readExisting, saveJson } from './genes.mjs';
import { writeStoreSearchTables } from './tables.mjs';

export const STORE_SITES = Object.freeze({
  cn: Object.freeze({
    site: 'cn',
    origin: 'https://www.cyagen.cn',
    searchPath: '/api/store/search',
    pageSize: 15,
    kind: 'cn',
  }),
  en: Object.freeze({
    site: 'en',
    origin: 'https://www.cyagen.com',
    searchPath: '/api/v1/store/search',
    pageSize: 10,
    kind: 'mouseatlas',
  }),
  jp: Object.freeze({
    site: 'jp',
    origin: 'https://www.cyagen.jp',
    searchPath: '/api/v1/store/search',
    pageSize: 10,
    kind: 'mouseatlas',
  }),
  kr: Object.freeze({
    site: 'kr',
    origin: 'https://www.cyagen.kr',
    searchPath: '/api/v1/store/search',
    pageSize: 10,
    kind: 'mouseatlas',
  }),
});

export function storeSite(site = 'cn') {
  if (!Object.hasOwn(STORE_SITES, site))
    throw new Error('Cyagen storefront commands support --site cn, en, jp or kr');
  return STORE_SITES[site];
}

const PRODUCT_ID = /^[a-z0-9][a-z0-9_.-]{0,127}$/i;
const TYPES = new Set(['mice-products', 'mice-bank']);
const SPECIES = { all: '__all__', mouse: 'Mouse', rat: 'Rat' };
const PRODUCT_FIELDS = [
  'id', 'name', 'title', 'is_verified_exist', 'additionals', 'mgis', 'strain', 'genes',
  'diseases', 'applications', 'research_overview', 'modification', 'scheme', 'strategys',
  'references', 'file',
];
const MOUSEATLAS_PRODUCT_FIELDS = [
  ...PRODUCT_FIELDS,
  'type', 'note', 'tags', 'common_name', 'chromosome', 'transcript', 'targeted',
  'ensembl', 'knockout_length',
];
const STORE_ORIGINS = new Set(Object.values(STORE_SITES).map(item => item.origin));

const productKey = id => typeof id === 'string' && PRODUCT_ID.test(id) ? id.toUpperCase() : null;
const productPageIdentity = {
  key: row => productKey(row?.id),
  missing: 'store_product_id_missing',
  overlapping: 'overlapping_store_products',
};

function catalogSearchUrl(config, keyword) {
  const query = encodeURIComponent(keyword);
  return config.kind === 'cn'
    ? `${config.origin}/store/search?keyword=${query}`
    : `${config.origin}/mouseatlas/list?keyword=${query}`;
}

async function request(fetcher, config, pathname, parameters = null) {
  const source = {
    url: config.origin + pathname, method: parameters ? 'POST' : 'GET', parameters,
    occurred_at: new Date().toISOString(),
  };
  const signal = AbortSignal.timeout(20000);
  try {
    const response = await fetcher(source.url, {
      method: source.method, redirect: 'error', credentials: 'omit', signal,
      headers: parameters
        ? { Accept: 'application/json', 'Content-Type': 'application/json' }
        : { Accept: 'text/html' },
      body: parameters ? JSON.stringify(parameters) : undefined,
    });
    source.http_status = response.status;
    if (!response.ok) throw responseError(response, await readErrorEnvelope(response), source);
    const mime = response.headers.get('content-type') ?? '';
    if (!(parameters ? /^application\/json\b/i : /^text\/html\b/i).test(mime)) {
      await response.body?.cancel().catch(() => {});
      throw new ApiError(parameters ? 'non_json_response' : 'non_html_response', null, source);
    }
    const data = parameters ? await response.json() : await response.text();
    if (parameters && config.kind === 'mouseatlas') {
      if (!data || typeof data !== 'object' || !Number.isInteger(data.code))
        throw new ApiError('store_list_schema_changed', null, source);
      if (data.code !== 200) throw responseError(response, data, source);
    }
    return { data, source: { ...source, retrieved_at: new Date().toISOString() } };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const kind = signal.aborted ? 'request_timeout'
      : error instanceof SyntaxError ? 'invalid_json' : 'transport_error';
    throw new ApiError(kind, null, source);
  }
}

async function searchPage(fetcher, config, keyword, species, page) {
  if (config.kind === 'cn') {
    const { data, source } = await request(fetcher, config, config.searchPath, {
      keyword, page, class: '', subclass: '', species: [SPECIES[species]],
      editing: ['__all__'], status: ['__all__'], verify_data: ['__all__'],
    });
    if (!Array.isArray(data?.data) || !Number.isSafeInteger(data.count) || data.count < 0)
      throw new ApiError('store_list_schema_changed', null, source);
    const expected = Math.min(config.pageSize, Math.max(0, data.count - (page - 1) * config.pageSize));
    if (data.data.length !== expected)
      throw new ApiError('inconsistent_store_page_size', null, source);
    const rows = data.data.map(row => ({
      ...row,
      product_url: productKey(row?.id) && TYPES.has(row.type)
        ? config.origin + '/' + row.type + '/' + encodeURIComponent(row.id)
        : null,
    }));
    return { source, data: { data: rows, meta: {
      total: data.count, filters: data.filters, class: data.class,
    } } };
  }

  const { data, source } = await request(fetcher, config, config.searchPath, {
    keyword, page, species: [SPECIES[species]],
    editing: ['__all__'], status: ['__all__'], verify_data: ['__all__'],
  });
  const total = data?.meta?.total;
  const limit = data?.meta?.limit ?? config.pageSize;
  if (!Array.isArray(data?.data) || !Number.isSafeInteger(total) || total < 0 ||
      !Number.isSafeInteger(limit) || limit < 1)
    throw new ApiError('store_list_schema_changed', null, source);
  const expected = Math.min(limit, Math.max(0, total - (page - 1) * limit));
  if (data.data.length !== expected)
    throw new ApiError('inconsistent_store_page_size', null, source);
  const rows = data.data.map(row => {
    const num = typeof row?.product_num === 'string' ? row.product_num.trim() : '';
    return {
      ...row,
      record_id: row?.id ?? null,
      id: num || null,
      name: row?.product_name ?? null,
      strain: row?.cell_line ?? null,
      modify: row?.editing ?? null,
      verified: row?.is_verified ?? null,
      product_url: productKey(num)
        ? config.origin + '/mouseatlas/' + encodeURIComponent(num)
        : null,
    };
  });
  return { source, data: { data: rows, meta: {
    total, page: data.meta.page ?? page, limit,
    filters: data.meta.filters, store_filters: data.meta.store_filters,
  } } };
}

// The CN storefront embeds a graph of JSON references in the initial page. Read only
// the known product fields and decode plain values without executing page code.
function cnProductData(html) {
  const match = /<script\b[^>]*\bid=["']__NUXT_DATA__["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html);
  if (!match) throw new Error('Product data is missing');
  const records = JSON.parse(match[1]);
  if (!Array.isArray(records)) throw new Error('Product data is not a reference list');
  const wrappers = new Set(['Reactive', 'ShallowReactive', 'Ref', 'ShallowRef']);
  const read = (index, depth) => {
    if (index === -1 || index === -2) return null;
    if (depth > 48 || !Number.isInteger(index) || !Object.hasOwn(records, index))
      throw new Error('Invalid product data reference');
    const value = records[index];
    return Array.isArray(value) && value.length === 2 && wrappers.has(value[0])
      ? read(value[1], depth + 1) : value;
  };
  const decode = (index, depth = 0) => {
    const value = read(index, depth);
    if (Array.isArray(value)) return value.map(ref => decode(ref, depth + 1));
    if (value && typeof value === 'object') return Object.fromEntries(
      Object.entries(value).map(([key, ref]) => [key, decode(ref, depth + 1)]),
    );
    return value;
  };
  const root = read(0, 0);
  const data = read(root?.data, 0);
  const product = read(data?.Product, 0);
  if (!product || typeof product !== 'object' || Array.isArray(product))
    throw new Error('Product data is missing');
  return {
    product: Object.fromEntries(
      PRODUCT_FIELDS.filter(field => Object.hasOwn(product, field)).map(field => [field, decode(product[field])]),
    ),
    alternateUrls: [],
  };
}

// Overseas MouseAtlas pages embed SSR JSON in window.__INITIAL_STORE__. Slice the
// balanced JSON object and read only known public product fields without executing code.
function extractInitialStore(html) {
  const scripts = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script\s*>/gi;
  for (const [, body] of html.matchAll(scripts)) {
    const assign = /\bwindow\.__INITIAL_STORE__\s*=\s*\{/.exec(body);
    if (!assign) continue;
    const start = assign.index + assign[0].length - 1;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < body.length; index++) {
      const char = body[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === '\\') escaped = true;
        else if (char === '"') inString = false;
      } else if (char === '"') {
        inString = true;
      } else if (char === '{') {
        depth++;
      } else if (char === '}') {
        depth--;
        if (depth === 0) return JSON.parse(body.slice(start, index + 1));
      }
    }
    throw new Error('Initial store JSON is truncated');
  }
  throw new Error('Initial store is missing');
}

function validAlternateUrl(href, productId) {
  if (typeof href !== 'string') return false;
  try {
    const url = new URL(href);
    return url.protocol === 'https:' && STORE_ORIGINS.has(url.origin) &&
      !url.username && !url.password && !url.port && !url.search && !url.hash &&
      productKey(url.pathname.split('/').at(-1)) === productKey(productId) &&
      /^\/(?:mouseatlas|mice-products|mice-bank)\/[a-z0-9][a-z0-9_.-]{0,127}$/i.test(url.pathname);
  } catch {
    return false;
  }
}

function mouseAtlasProductData(html) {
  const store = extractInitialStore(html);
  const raw = store?.asyncs?.service?.Products;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Product data is missing');
  const product = Object.fromEntries(
    MOUSEATLAS_PRODUCT_FIELDS
      .filter(field => Object.hasOwn(raw, field) && raw[field] !== undefined)
      .map(field => [field, raw[field]]),
  );
  product.id = typeof raw.num === 'string' ? raw.num.trim() : '';
  const alternateUrls = Array.isArray(store?.settings?.hreflangs)
    ? store.settings.hreflangs
        .filter(item => typeof item?.lang === 'string' && item.lang.trim() && validAlternateUrl(item?.href, product.id))
        .map(({ lang, href }) => ({ lang: lang.trim(), href }))
    : [];
  return { product, alternateUrls };
}

async function getProduct(fetcher, config, id) {
  const lookup = await searchPage(fetcher, config, id, 'all', 1);
  const { data: rows, meta: { total } } = lookup.data;
  const candidates = rows.filter(row => productKey(row.id) === id);
  const evidence = { source: lookup.source, total, candidate_count: candidates.length };
  if (!candidates.length) {
    return { id, status: total === rows.length ? 'not_found' : 'partial', lookup: evidence,
      ...(total === rows.length ? {} : { error: 'exact_product_not_resolved' }) };
  }
  const [row] = candidates;
  if (candidates.length !== 1 || !row.product_url) {
    return { id, status: 'partial', error: 'product_route_unverified', lookup: evidence,
      candidates: candidates.map(({ id, name, type }) => ({ id, name, type })) };
  }
  const entry = { id, type: row.type ?? null, product_url: row.product_url, lookup: evidence };
  try {
    const { data, source } = await request(fetcher, config, new URL(row.product_url).pathname);
    let parsed;
    try {
      parsed = config.kind === 'cn' ? cnProductData(data) : mouseAtlasProductData(data);
    } catch {
      throw new ApiError('store_product_schema_changed', null, source);
    }
    const { product, alternateUrls } = parsed;
    if (productKey(product.id) !== id || typeof product.name !== 'string' || !product.name.trim())
      throw new ApiError('store_product_identity_unverified', null, source);
    const type = entry.type ?? (typeof product.type === 'string' && product.type.trim() ? product.type : null);
    return {
      ...entry,
      ...(type ? { type } : {}),
      ...(alternateUrls.length ? { alternate_urls: alternateUrls } : {}),
      status: 'complete',
      source,
      product,
    };
  } catch (error) {
    return { ...entry, status: 'failed', error_detail: errorDetail(error, 'store_product_page') };
  }
}

export async function runStore({ command, options, input, directory, fetcher = globalThis.fetch }) {
  const config = storeSite(options.site);
  const filename = path.join(directory, command + '.json');
  if (command === 'store-search') {
    const keyword = options.keyword?.trim();
    const species = options.species ?? 'all';
    const maxPages = Number(options['max-pages'] ?? 20);
    if (!keyword || keyword.length > 200) throw new Error('Specify a non-empty --keyword up to 200 characters');
    if (!Object.hasOwn(SPECIES, species)) throw new Error('Specify --species all, mouse or rat');
    if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 1000)
      throw new Error('Specify max-pages from 1 to 1000');
    const prior = await readExisting(filename);
    if (options.resume && !prior) throw new Error('No store-search.json to resume in this output directory');
    if (prior && (!options.resume || prior.origin !== config.origin || prior.keyword !== keyword || prior.species !== species))
      throw new Error('Use --resume with the original store site, keyword and species or use a new output directory');
    const state = prior ?? {
      schema_version: 1,
      command,
      site: config.site,
      origin: config.origin,
      keyword,
      species,
      catalog_search_url: catalogSearchUrl(config, keyword),
    };
    state.site ||= config.site;
    state.catalog_search_url ||= catalogSearchUrl(config, keyword);
    const save = async results => {
      state.results = results;
      state.status = results.status;
      await saveJson(filename, state);
    };
    const client = { request: (_method, _pathname, { number }) => searchPage(fetcher, config, keyword, species, number) };
    const results = await collectPages(client, config.searchPath, {}, {
      maxPages, prior: state.results, pageIdentity: productPageIdentity, save,
    });
    await save(results);
    const tables = options.tables === 'none' ? {} : await writeStoreSearchTables(state, directory);
    return {
      status: state.status, site: config.site, origin: config.origin,
      catalog_search_url: state.catalog_search_url, filename,
      total: results.total, rows: results.rows.length, pages: results.pages.length,
      ...(results.error ? { error: results.error } : {}), tables,
    };
  }

  if (options.input && options.id) throw new Error('Use either --input or --id');
  const ids = Array.isArray(input) ? input.map(id => productKey(typeof id === 'string' ? id.trim() : id))
    : input === undefined ? [productKey(options.id?.trim())] : [];
  if (!ids.length || ids.length > 20 || ids.some(id => !id))
    throw new Error('Provide a product --id or an --input JSON array of 1 to 20 product numbers');
  if (await readExisting(filename)) throw new Error('Result file already exists; use a new output directory');
  const requestedIds = [...new Set(ids)];
  const state = {
    schema_version: 1, command, site: config.site, origin: config.origin,
    requested_ids: requestedIds, status: 'partial', entries: [],
  };
  for (const id of requestedIds) {
    try {
      state.entries.push(await getProduct(fetcher, config, id));
    } catch (error) {
      state.entries.push({ id, status: 'failed', error_detail: errorDetail(error, 'store_product_lookup') });
    }
    await saveJson(filename, state);
  }
  if (state.entries.every(entry => entry.status === 'complete')) state.status = 'complete';
  if (state.entries.every(entry => entry.status === 'not_found')) state.status = 'not_found';
  if (state.entries.every(entry => entry.status === 'failed')) state.status = 'failed';
  await saveJson(filename, state);
  return {
    status: state.status, site: config.site, origin: config.origin, filename,
    entries: state.entries.map(({ id, status, product_url }) => ({ id, status, ...(product_url ? { product_url } : {}) })),
  };
}
