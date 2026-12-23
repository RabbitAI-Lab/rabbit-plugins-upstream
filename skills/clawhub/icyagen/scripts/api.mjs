// Standalone Node module; never reads a browser profile, credentials or environment files.
export const SITES = Object.freeze({
  cn: 'https://www.icyagen.cn',
  en: 'https://www.icyagen.com',
});

export function siteOrigin(site = 'cn') {
  if (!Object.hasOwn(SITES, site)) throw new Error('Unknown site. Use cn or en');
  return SITES[site];
}

export class ApiError extends Error {
  constructor(kind, status = null, source = null, diagnostics = {}) {
    super(`${kind}${status === null ? '' : ` (${status})`}${diagnostics.message ? `: ${diagnostics.message}` : ''}`);
    this.kind = kind;
    this.status = status;
    this.source = source;
    this.diagnostics = diagnostics;
  }
}

export function errorDetail(error, stage) {
  const source = error instanceof ApiError ? error.source : null;
  return {
    kind: error instanceof ApiError ? error.kind : 'unexpected_error',
    http_status: Number.isInteger(source?.http_status)
      ? source.http_status
      : error instanceof ApiError && error.kind === 'http_error' && Number.isInteger(error.status)
        ? error.status
        : null,
    ...(error instanceof ApiError &&
    error.kind === 'application_error' &&
    Number.isInteger(error.status)
      ? { application_code: error.status }
      : {}),
    ...(error instanceof ApiError ? error.diagnostics : {}),
    stage,
    method: source?.method ?? null,
    url: source?.url ?? null,
    occurred_at: source?.occurred_at ?? source?.retrieved_at ?? new Date().toISOString(),
  };
}

export function diagnosticMessage(value) {
  if (typeof value !== 'string') return undefined;
  const message = value.replace(/[\x00-\x1f\x7f\u2028-\u202e\u2066-\u2069]+/g, ' ').trim();
  if (/(?:\b(?:authorization|cookie|password|token|secret|api[-_ ]?key)\s*[:=]|\bbearer\s+\S+|https?:\/\/\S+\?|\beyJ[\w-]+\.[\w-]+\.[\w-]+|-----BEGIN )/i.test(message))
    return undefined;
  return message.slice(0, 300) || undefined;
}

const diagnosticCode = value =>
  typeof value === 'string' && /^[\w.-]{1,128}$/.test(value) ? value : undefined;

function validationFields(envelope) {
  const items = Array.isArray(envelope?.data) ? envelope.data : envelope?.detail;
  if (!Array.isArray(items)) return [];
  return items.slice(0, 10).flatMap(item => {
    const location = item?.loc;
    if (!Array.isArray(location) || !['body', 'query', 'path', 'header'].includes(location[0]) ||
        location.length < 2 || location.length > 12 ||
        !location.every(part => Number.isSafeInteger(part) || diagnosticCode(part))) return [];
    const type = diagnosticCode(item.error_type ?? item.type);
    const message = diagnosticMessage(item.msg);
    return [{ location, ...(type ? { type } : {}), ...(message ? { message } : {}) }];
  });
}

export function responseError(response, envelope, source, kind = response.ok ? 'application_error' : 'http_error') {
  const httpStatus = response.status;
  const applicationCode = Number.isInteger(envelope?.code) ? envelope.code : null;
  const messageCode = diagnosticCode(envelope?.msg_code);
  const requestId = diagnosticCode(envelope?.data?.msg_id);
  const fields = applicationCode === 422 || httpStatus === 422 ? validationFields(envelope) : [];
  const message = diagnosticMessage(envelope?.msg) ??
    (fields.length ? diagnosticMessage(envelope.detail?.[0]?.msg) : undefined);
  const retryAfter = response.headers?.get('retry-after')?.trim();
  const seconds = retryAfter && /^\d{1,9}$/.test(retryAfter) ? Number(retryAfter) : null;
  const retryAt = retryAfter && seconds === null && /^[A-Za-z0-9 ,:]{10,40}$/.test(retryAfter)
    ? Date.parse(retryAfter) : NaN;
  return new ApiError(kind, response.ok ? applicationCode : httpStatus, { ...source, http_status: httpStatus }, {
    ...(applicationCode === null ? {} : { application_code: applicationCode }),
    ...(messageCode ? { message_code: messageCode } : {}),
    ...(requestId ? { request_id: requestId } : {}),
    ...(message ? { message } : {}),
    ...(fields.length ? { validation_fields: fields } : {}),
    ...(seconds !== null ? { retry_after_seconds: seconds } : {}),
    ...(Number.isFinite(retryAt) ? { retry_after_at: new Date(retryAt).toISOString() } : {}),
  });
}

export function isRequestValidationRejection(error) {
  if (!(error instanceof ApiError)) return false;
  const { application_code, message_code, validation_fields } = error.diagnostics;
  if (!validation_fields?.some(field => field.location[0] === 'body')) return false;
  return (['application_error', 'business_error'].includes(error.kind) &&
    application_code === 422 && message_code === 'M422100000') ||
    (error.kind === 'http_error' && error.status === 422);
}

export async function readErrorEnvelope(response) {
  if (!response.body) return null;
  if (!/application\/(?:json|[\w.+-]+\+json)\b/i.test(response.headers.get('content-type') ?? '')) {
    await response.body.cancel().catch(() => {});
    return null;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.byteLength;
      if (size > 32768) {
        await reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export function createClient({ site = 'cn', fetcher = globalThis.fetch, timeoutMs = 20000 } = {}) {
  const origin = siteOrigin(site);
  return {
    origin,
    async request(method, pathname, body, query) {
      // Endpoints are constructed by the caller, never taken from downloaded text.
      if (!pathname.startsWith('/api/v1/') || /[?#\\]/.test(pathname))
        throw new Error('Expected an iCyagen API path');
      const url = new URL(origin + pathname);
      for (const [key, value] of Object.entries(query || {}))
        url.searchParams.set(key, String(value));
      let response;
      const source = { method, url: url.href, occurred_at: new Date().toISOString() };
      const signal = AbortSignal.timeout(timeoutMs);
      try {
        response = await fetcher(url.href, {
          method,
          redirect: 'error',
          credentials: 'omit',
          signal,
          headers:
            body === undefined
              ? { Accept: 'application/json' }
              : {
                  Accept: 'application/json',
                  'Content-Type': 'application/json',
                },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (error) {
        throw new ApiError(signal.aborted || error?.name === 'TimeoutError' ? 'request_timeout' : 'transport_error', null, source);
      }
      source.http_status = response.status;
      if (!response.ok) throw responseError(response, await readErrorEnvelope(response), source);
      if (!(response.headers.get('content-type') || '').includes('application/json'))
        throw new ApiError('non_json_response', null, source);
      let envelope;
      try {
        envelope = await response.json();
      } catch {
        throw new ApiError(signal.aborted ? 'request_timeout' : 'invalid_json', null, source);
      }
      const emptyModelReferences = response.status === 200 && method === 'POST' &&
        /^\/api\/v1\/model\/[^/]+\/references$/.test(url.pathname) && body?.number === 1 &&
        envelope?.code === 4041 && envelope?.msg_code === 'M404110001';
      if (!emptyModelReferences && (
        !envelope ||
        typeof envelope !== 'object' ||
        envelope.code !== 200 ||
        !Object.hasOwn(envelope, 'data')
      ))
        throw envelope?.code === 200
          ? new ApiError('response_schema_changed', null, source)
          : responseError(response, envelope, source);
      return {
        data: emptyModelReferences ? { data: [], meta: { total: 0 } } : envelope.data,
        source: {
          url: url.href,
          method,
          parameters: body ?? query ?? null,
          retrieved_at: new Date().toISOString(),
          ...(emptyModelReferences ? {
            http_status: response.status,
            application_code: envelope.code,
            message_code: envelope.msg_code,
          } : {}),
        },
      };
    },
  };
}

export function validTranscriptList(response) {
  const rows = response?.data?.data;
  return Array.isArray(rows) && rows.every((row) => typeof row?.id === 'string' && row.id.trim());
}

export async function readTranscripts(client, geneId) {
  const response = await client.request('GET', '/api/v1/gene/' + geneId + '/transcripts');
  if (!validTranscriptList(response))
    throw new ApiError('transcript_list_schema_changed', null, response.source);
  return response;
}

export async function readTranscriptStructure(client, geneId, mode = 'tool') {
  const response = await client.request('GET', '/api/v1/gene/transcripts', undefined, {
    id: geneId,
    type: mode,
  });
  const data = response.data;
  if (String(data?.id) !== String(geneId) ||
    !Array.isArray(data?.transcripts) ||
    !data.transcripts.every((group) => Array.isArray(group?.data) &&
      group.data.every((row) => typeof row?.id === 'string' && row.id.trim())))
    throw new ApiError('transcript_structure_unverified', null, response.source);
  return response;
}

export function asoCoordinateBounds(sortedExons) {
  const firstEnd = sortedExons[0]?.[1];
  const lastStart = sortedExons.at(-1)?.[0];
  if (sortedExons.length < 2 || !Number.isSafeInteger(firstEnd) ||
      !Number.isSafeInteger(lastStart) || lastStart - firstEnd < 2) return null;
  return { min: firstEnd + 1, max: lastStart - 1 };
}

export function relatedHasTranscript(related, transcriptId) {
  if (!Array.isArray(related?.transcripts)) return related?.transcript_id === transcriptId;
  return related.transcripts.some(group =>
    Array.isArray(group?.data) && group.data.some(row => row?.id === transcriptId));
}

function inconsistentPage(previousCount, rowCount, total) {
  return previousCount + rowCount > total || (rowCount === 0 && previousCount < total);
}

const genePageIdentity = {
  key: row => [row?.id, row?.species].every(value => /^\d+$/.test(String(value ?? '')))
    ? `${row.species}:${row.id}` : null,
  missing: 'gene_page_identity_missing',
  overlapping: 'overlapping_gene_page',
};

function checkPageIdentity(rows, seen, { key, missing, overlapping }) {
  const keys = rows.map(key);
  if (keys.some(value => value === null)) return missing;
  if (new Set(keys).size !== keys.length || keys.some(key => seen.has(key)))
    return overlapping;
  for (const key of keys) seen.add(key);
  return null;
}

export async function collectPages(
  client,
  pathname,
  body,
  { maxPages = 20, prior, save = async () => {}, pageIdentity } = {},
) {
  const result = prior
    ? structuredClone(prior)
    : { status: 'partial', rows: [], pages: [], total: null };
  const identity = pageIdentity ?? (pathname === '/api/v1/search' && body.type === 'gene'
    ? genePageIdentity : null);
  const seen = new Set();
  // Older output could include an inconsistent page and later pages derived from it.
  let previousCount = 0;
  const invalidPage = result.pages.findIndex(({ data }) => {
    if (inconsistentPage(previousCount, data.data.length, data.meta.total) ||
        (identity && checkPageIdentity(data.data, seen, identity))) return true;
    previousCount += data.data.length;
    return false;
  });
  if (invalidPage !== -1) {
    result.pages.length = invalidPage;
    result.rows = result.pages.flatMap((page) => page.data.data);
    result.total = result.pages.at(-1)?.data.meta.total ?? null;
    result.status = 'partial';
  }
  delete result.error;
  delete result.error_detail;
  if (result.status === 'complete') return result;
  result.status = 'partial';
  const signatures = new Set(result.pages.map((page) => JSON.stringify(page.data.data)));
  for (let number = result.pages.length + 1; number <= maxPages; number++) {
    let page;
    try {
      page = await client.request('POST', pathname, { ...body, number, limit: 10 });
      delete result.error_detail;
      if (
        !Array.isArray(page.data?.data) ||
        !Number.isSafeInteger(page.data?.meta?.total) ||
        page.data.meta.total < 0
      )
        throw new ApiError('list_schema_changed', null, page.source);
    } catch (error) {
      result.error = error.kind || 'request_failed';
      result.error_detail = errorDetail(error, 'page_fetch');
      await save(result);
      return result;
    }
    const total = page.data.meta.total;
    const rows = page.data.data;
    const signature = JSON.stringify(rows);
    if (rows.length && signatures.has(signature)) {
      result.error = 'repeated_page';
      await save(result);
      return result;
    }
    if (result.total !== null && result.total !== total) {
      result.error = 'total_changed_resume_in_new_output';
      await save(result);
      return result;
    }
    if (inconsistentPage(result.rows.length, rows.length, total)) {
      result.error = 'inconsistent_pagination';
      result.error_detail = errorDetail(new ApiError(result.error, null, page.source), 'page_fetch');
      await save(result);
      return result;
    }
    const pageIssue = identity ? checkPageIdentity(rows, seen, identity) : null;
    if (pageIssue) {
      result.error = pageIssue;
      result.error_detail = errorDetail(new ApiError(pageIssue, null, page.source), 'page_validation');
      await save(result);
      return result;
    }
    result.total = total;
    result.pages.push(page);
    delete result.error_detail;
    result.rows.push(...rows);
    signatures.add(signature);
    if (result.rows.length === total) result.status = 'complete';
    await save(result);
    if (result.status === 'complete') return result;
  }
  result.error = 'page_budget_reached';
  await save(result);
  return result;
}

export function resolveGene(rows, input, species, complete) {
  const query = String(input).toLowerCase();
  const candidates = rows.filter((row) => String(row.species) === species);
  const exact = candidates.filter(
    (row) => String(row.id) === input || String(row.name).toLowerCase() === query,
  );
  const aliases = candidates.filter(
    (row) =>
      Array.isArray(row.alias) && row.alias.some((alias) => String(alias).toLowerCase() === query),
  );
  const matches = [
    ...new Map((exact.length ? exact : aliases).map((row) => [String(row.id), row])).values(),
  ];
  // A truncated candidate list cannot establish an unambiguous alias match.
  if (!complete) return { status: 'partial', candidates: matches.length ? matches : candidates };
  if (matches.length === 1)
    return {
      status: 'resolved',
      gene: matches[0],
      matched_by: exact.length ? 'id_or_symbol' : 'alias',
    };
  return {
    status: matches.length > 1 || candidates.length ? 'needs_input' : 'not_found',
    candidates: matches.length ? matches : candidates,
  };
}
