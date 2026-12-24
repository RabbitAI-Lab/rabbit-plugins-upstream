// Anonymous, same-process AI adapter. Never imports or persists browser identity.
import { createInterface } from 'node:readline';
import { createHash, randomBytes } from 'node:crypto';
import {
  chmod, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, rmdir, writeFile,
} from 'node:fs/promises';
import { createConnection, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ApiError, errorDetail, isRequestValidationRejection, readErrorEnvelope, responseError, SITES } from './api.mjs';
import { projectAiReply, createAiStreamObserver } from './ai-observe.mjs';

const ID = /^[a-zA-Z0-9-]+$/;
const NUMERIC_ID = /^\d{1,32}$/;
const TRANSCRIPT_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const STRAINS_BY_SPECIES = {
  10090: ['C57BL/6JCya', 'C57BL/6NCya'],
  10116: ['SD', 'F344', 'Wistar', 'Other'],
};
const AA_RE = /^[ARNDCQEGHILKMFPSTWYV*]$/;
const CODON_RE = /^[ACGT]{3}$/;
const DNA_RE = /^[ACGT]+$/;
const fail = (kind, http_status = null) => Object.assign(new Error(kind), { kind, http_status });

function cleanLocusList(items, allowedSpecies, { defaultSpecies = null, requireSpecies = false } = {}) {
  if (!Array.isArray(items) || !items.length) throw fail('missing_locus');
  const cleaned = [];
  for (const p of items) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw fail('unsupported_locus');
    const species = p.species === undefined || p.species === null || p.species === ''
      ? defaultSpecies
      : String(p.species);
    if ((requireSpecies && !p.species) || !species || !allowedSpecies.includes(species))
      throw fail('unsupported_locus');
    if (p.type === 'substitution') {
      if (
        !Number.isSafeInteger(p.site) ||
        p.site < 1 ||
        !AA_RE.test(p.origin_aa || '') ||
        !AA_RE.test(p.target_aa || '') ||
        !CODON_RE.test(p.origin_codon || '') ||
        !CODON_RE.test(p.target_codon || '')
      )
        throw fail('unsupported_locus');
      cleaned.push({
        type: 'substitution',
        species,
        site: p.site,
        origin_aa: p.origin_aa,
        target_aa: p.target_aa,
        origin_codon: p.origin_codon,
        target_codon: p.target_codon,
      });
    } else if (p.type === 'insertion') {
      if (!Number.isSafeInteger(p.site) || p.site < 1 || !DNA_RE.test(p.base || ''))
        throw fail('unsupported_locus');
      cleaned.push({ type: 'insertion', species, site: p.site, base: p.base });
    } else if (p.type === 'deletion') {
      if (
        !p.range ||
        !Number.isSafeInteger(p.range.start) ||
        !Number.isSafeInteger(p.range.end) ||
        p.range.start < 1 ||
        p.range.end < p.range.start ||
        !DNA_RE.test(p.base || '')
      )
        throw fail('unsupported_locus');
      cleaned.push({
        type: 'deletion',
        species,
        range: { start: p.range.start, end: p.range.end },
        base: p.base,
      });
    } else if (p.type === 'indel') {
      if (
        !p.range ||
        !Number.isSafeInteger(p.range.start) ||
        !Number.isSafeInteger(p.range.end) ||
        p.range.start < 1 ||
        p.range.end < p.range.start ||
        !DNA_RE.test(p.origin_base || '') ||
        !DNA_RE.test(p.target_base || '')
      )
        throw fail('unsupported_locus');
      cleaned.push({
        type: 'indel',
        species,
        range: { start: p.range.start, end: p.range.end },
        origin_base: p.origin_base,
        target_base: p.target_base,
      });
    } else {
      throw fail('unsupported_locus');
    }
  }
  return cleaned;
}

function summarizeTranscripts(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    id: item?.id,
    name: item?.name,
    ...(item?.aa_length !== undefined ? { aa_length: item.aa_length } : {}),
    ...(item?.length !== undefined ? { length: item.length } : {}),
    ...(item?.tag !== undefined ? { tag: item.tag } : {}),
    ...(Array.isArray(item?.exons) ? { exons: item.exons } : {}),
    ...(Array.isArray(item?.cds) ? { cds: item.cds } : {}),
  }));
}

/** Private host-only jar for this newly created anonymous client, never a browser jar. */
export function createAnonymousTransport({
  origin,
  fetchImpl = fetch,
  timeoutMs = 180000,
  maxStreamMs = Math.max(timeoutMs, 20 * 60000),
} = {}) {
  if (!Object.values(SITES).includes(origin)) throw fail('unsupported_origin');
  const jar = new Map();
  return async function request(path, { method = 'GET', body, stream = false, signal } = {}) {
    const url = new URL(path, origin);
    if (url.origin !== origin || !path.startsWith('/') || path.startsWith('//'))
      throw fail('cross_origin');
    const source = { method, url: url.origin + url.pathname, occurred_at: new Date().toISOString() };
    const now = Date.now();
    const applicable = [...jar.values()].filter(
      (c) =>
        c.expires > now &&
        (url.pathname === c.path ||
          url.pathname.startsWith(c.path.endsWith('/') ? c.path : c.path + '/')),
    );
    const headers = { Accept: stream ? 'text/event-stream' : 'application/json' };
    if (applicable.length)
      headers.Cookie = applicable
        .sort((a, b) => b.path.length - a.path.length)
        .map((c) => c.pair)
        .join('; ');
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const requestSignal = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;
    const requestTimer = setTimeout(() => controller.abort(), timeoutMs);
    requestTimer.unref?.();
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        redirect: 'manual',
        signal: requestSignal,
        credentials: 'omit',
      });
    } catch (error) {
      clearTimeout(requestTimer);
      const kind = signal?.aborted ? 'request_interrupted'
        : controller.signal.aborted || error?.name === 'TimeoutError' ? 'request_timeout' : 'transport_error';
      throw new ApiError(kind, null, source);
    }
    // Process only this client's normal server response, never expose header values.
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(';');
      const equals = pair.indexOf('=');
      if (equals < 1) continue;
      const attrs = new Map(
        attributes.map((a) => {
          const [k, ...v] = a.trim().split('=');
          return [k.toLowerCase(), v.join('=')];
        }),
      );
      if (
        attrs.has('domain') &&
        attrs.get('domain').replace(/^\./, '').toLowerCase() !== url.hostname
      )
        continue;
      const defaultPath = url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1) || '/';
      const cookiePath = attrs.get('path')?.startsWith('/') ? attrs.get('path') : defaultPath;
      let expires = attrs.has('expires') ? Date.parse(attrs.get('expires')) : Infinity;
      if (!Number.isFinite(expires)) expires = Infinity;
      if (attrs.has('max-age') && /^-?\d+$/.test(attrs.get('max-age')))
        expires = now + Number(attrs.get('max-age')) * 1000;
      const key = pair.slice(0, equals) + ':' + cookiePath;
      if (expires <= now) jar.delete(key);
      else jar.set(key, { pair, path: cookiePath, expires });
    }
    if (!response.ok) {
      try {
        throw responseError(response, await readErrorEnvelope(response), source);
      } finally {
        clearTimeout(requestTimer);
      }
    }
    if (stream) {
      if (response.headers.get('content-type')?.includes('application/json')) {
        try {
          const envelope = await readErrorEnvelope(response);
          if (Number.isInteger(envelope?.code) && envelope.code !== 200)
            throw responseError(response, envelope, source, 'business_error');
          throw new ApiError('not_event_stream', null, { ...source, http_status: response.status });
        } finally {
          clearTimeout(requestTimer);
        }
      }
      clearTimeout(requestTimer);
      if (!response.body) return response;
      // SSE 流式响应按数据块空闲时间计时并设总时长上限，避免长推理在正常输出中被提前掐断。
      const reader = response.body.getReader();
      let timedOut = false;
      let chunkTimer;
      const abortStream = () => {
        timedOut = true;
        controller.abort();
        reader.cancel().catch(() => {});
      };
      const totalTimer = setTimeout(abortStream, maxStreamMs);
      totalTimer.unref?.();
      const onExternalAbort = () => {
        controller.abort();
        reader.cancel().catch(() => {});
      };
      if (signal) {
        if (signal.aborted) onExternalAbort();
        else signal.addEventListener('abort', onExternalAbort, { once: true });
      }
      const clearTimers = () => {
        clearTimeout(chunkTimer);
        clearTimeout(totalTimer);
        signal?.removeEventListener('abort', onExternalAbort);
      };
      const armChunk = () => {
        clearTimeout(chunkTimer);
        chunkTimer = setTimeout(abortStream, timeoutMs);
      };
      armChunk();
      const wrapped = new ReadableStream({
        async pull(streamController) {
          try {
            const { done, value } = await reader.read();
            if (timedOut) {
              clearTimers();
              streamController.error(fail('network_or_timeout'));
              return;
            }
            if (done) {
              clearTimers();
              streamController.close();
            } else {
              armChunk();
              streamController.enqueue(value);
            }
          } catch (error) {
            clearTimers();
            streamController.error(timedOut ? fail('network_or_timeout') : error);
          }
        },
        async cancel(reason) {
          clearTimers();
          try {
            await reader.cancel(reason);
          } catch {}
        },
      });
      return new Response(wrapped, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
    try {
      if (path === '/agent') {
        await response.body?.cancel();
        return null;
      }
      const data = await response.json();
      if (data?.code !== 200) throw responseError(response, data, source, 'business_error');
      return data;
    } catch (e) {
      if (e.kind) throw e;
      if (controller.signal.aborted || signal?.aborted) throw fail('network_or_timeout');
      throw fail('invalid_json');
    } finally {
      clearTimeout(requestTimer);
    }
  };
}

/** One live process owns one newly created thread. No imports, listing or automatic replay. */
export function createAiSession({ request, out, emit = () => {} } = {}) {
  let threadId,
    replyId,
    observation,
    state = 'draft',
    initialized = false,
    serial = 0,
    lastSavedObservation = null,
    cancelActiveStream = null,
    stopping = null,
    lastStop = null,
    acknowledgedStopReplyId = null;
  const snapshot = () => ({ thread_id: threadId || null, reply_id: replyId || null, state });
  async function historyAfterStop(stop) {
    return {
      activeStream: false,
      result: await stop.catch(() => ({ ...snapshot(), history_error: 'history_changed_during_stop' })),
    };
  }
  async function saveObservation(observed) {
    const json = JSON.stringify(observed, null, 2) + '\n';
    if (lastSavedObservation?.json === json) return lastSavedObservation.pending;
    const stem = resolve(out, String(++serial).padStart(3, '0') + '-' + observed.reply_id);
    const files = { observation: stem + '.json', markdown: stem + '.md' };
    const pending = (async () => {
      await mkdir(out, { recursive: true });
      await writeFile(files.observation, json, { mode: 0o600 });
      await writeFile(files.markdown, observed.messages.map((m) => m.text).join('\n\n'), { mode: 0o600 });
      return files;
    })();
    lastSavedObservation = { json, pending };
    try {
      return await pending;
    } catch (error) {
      if (lastSavedObservation?.pending === pending) lastSavedObservation = null;
      throw error;
    }
  }
  async function readHistory({ duringStop = false } = {}) {
    const knownThread = threadId;
    const knownReply = replyId;
    const stopAtStart = lastStop;
    const superseded = () => !duringStop && lastStop !== stopAtStart;
    try {
      const envelope = await request('/api/v1/agent/' + knownThread);
      if (superseded()) return historyAfterStop(lastStop);
      const observed = projectAiReply(envelope, { threadId: knownThread, replyId: knownReply });
      const unresolvedSubmission = state === 'submission_unknown';
      if (
        !unresolvedSubmission &&
        acknowledgedStopReplyId === knownReply &&
        observed.state === 'needs_review' &&
        observed.forms.length === 0 &&
        observed.messages.length > 0 &&
        observed.messages.every((message) => message.status === 'success' && !message.text.trim())
      ) {
        // After an acknowledged stop the site can close the stream with an empty success row.
        observed.observed_reply_state = observed.state;
        observed.state = 'interrupted';
      }
      observation = observed;
      if (!unresolvedSubmission) state = observed.state;
      const files = await saveObservation(observed);
      if (superseded()) return historyAfterStop(lastStop);
      return {
        activeStream: String(envelope?.data?.related_sse_id || '') === String(knownReply),
        result: {
          ...observed,
          ...(unresolvedSubmission ? { state: 'submission_unknown', observed_reply_state: observed.state } : {}),
          files,
        },
      };
    } catch (error) {
      if (superseded()) return historyAfterStop(lastStop);
      throw error;
    }
  }
  async function history() {
    return (await readHistory()).result;
  }
  async function generate() {
    const stopAtStart = lastStop;
    const observer = createAiStreamObserver();
    const controller = new AbortController();
    let transport = 'ended';
    let transportError;
    let reader;
    cancelActiveStream = () => {
      controller.abort();
      void reader?.cancel().catch(() => {});
    };
    try {
      const response = await request('/api/v1/agent/' + threadId, {
        method: 'POST',
        body: { id: replyId },
        stream: true,
        signal: controller.signal,
      });
      if (controller.signal.aborted || !response.headers.get('content-type')?.includes('text/event-stream')) {
        await response.body?.cancel();
        throw fail('not_event_stream');
      }
      reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        observer.push(value);
      }
    } catch (e) {
      transport = e.kind || 'stream_interrupted';
      if (e instanceof ApiError) transportError = errorDetail(e, 'stream');
    } finally {
      cancelActiveStream = null;
      reader?.releaseLock?.();
    }
    if (controller.signal.aborted) transport = 'interrupted';
    const filtered = observer.finish();
    const pendingStop = stopping ?? (lastStop !== stopAtStart ? lastStop : null);
    if (pendingStop) {
      try {
        return { ...(await pendingStop), transport, ...(transportError ? { transport_error_detail: transportError } : {}) };
      } catch {
        // stop 失败时回退由当前调用读取历史状态。
      }
    }
    try {
      return { ...(await history()), transport, ...(transportError ? { transport_error_detail: transportError } : {}) };
    } catch (e) {
      return {
        ...snapshot(),
        transport,
        history_error: e.kind || 'history_failed',
        ...(transportError ? { transport_error_detail: transportError } : {}),
        ...(e instanceof ApiError ? { history_error_detail: errorDetail(e, 'history') } : {}),
        partial_text: filtered.text,
        complete: false,
      };
    }
  }
  async function validateForm(payload) {
    const current = observation?.forms.find(
      (f) => f.type === 'point_mutation' && f.status === 'interrupted',
    );
    if (!current || state !== 'awaiting_user') throw fail('no_active_form');
    const v = current.values;
    const species = String(v.species || '');
    if (
      !['10090', '10116', '9606'].includes(species) ||
      !payload ||
      String(payload.gene?.id) !== String(v.gene?.id) ||
      String(payload.species) !== species ||
      !v.transcripts?.some((t) => t.id === payload.transcript_id)
    )
      throw fail('form_identity_or_transcript');
    if (typeof payload.restriction_digest !== 'boolean') throw fail('unsupported_form_value');

    let cleanStrain = '';
    let cleanHomology;
    let allowedLocusSpecies = [species];

    if (species === '9606') {
      if (payload.strain !== undefined && payload.strain !== '') throw fail('unsupported_form_value');
      if (!payload.homology || typeof payload.homology !== 'object' || Array.isArray(payload.homology))
        throw fail('homology_required');
      // 后端历史接口在人类表单可能误填人类转录本，优先调公开同源接口核验鼠源基因与转录本。
      let reference = null;
      try {
        const homoResp = await request(
          '/api/v1/agent/point_mutation/homology?id=' + encodeURIComponent(String(v.gene.id)),
        );
        if (homoResp?.data?.id && Array.isArray(homoResp.data.transcripts)) {
          reference = {
            id: String(homoResp.data.id),
            name: homoResp.data.name,
            species: String(homoResp.data.species || ''),
            transcripts: homoResp.data.transcripts,
          };
        }
      } catch {
        // 实时同源接口不可用时回退核对历史表单附带的同源字段。
      }
      if (!reference && v.homology?.gene?.id && Array.isArray(v.homology?.transcripts)) {
        reference = {
          id: String(v.homology.gene.id),
          name: v.homology.gene.name,
          species: String(v.homology.species || ''),
          transcripts: v.homology.transcripts,
        };
      }
      const homoSpecies = String(payload.homology.species || '');
      if (
        !reference ||
        !Object.hasOwn(STRAINS_BY_SPECIES, homoSpecies) ||
        (reference.species && reference.species !== homoSpecies) ||
        String(payload.homology.gene?.id) !== reference.id ||
        !reference.transcripts.some((t) => t.id === payload.homology.transcript_id)
      )
        throw fail('homology_identity_or_transcript');
      if (!STRAINS_BY_SPECIES[homoSpecies].includes(payload.homology.strain))
        throw fail('unsupported_form_value');
      cleanHomology = {
        gene: { id: reference.id, name: reference.name ?? payload.homology.gene?.name ?? '' },
        species: homoSpecies,
        strain: payload.homology.strain,
        transcript_id: payload.homology.transcript_id,
      };
      allowedLocusSpecies = ['9606', homoSpecies];
    } else {
      if (payload.homology && (payload.homology.visible || Object.keys(payload.homology).length > 0))
        throw fail('homology_not_supported');
      if (!STRAINS_BY_SPECIES[species].includes(payload.strain))
        throw fail('unsupported_form_value');
      cleanStrain = payload.strain;
    }

    const locus = cleanLocusList(payload.locus, allowedLocusSpecies, { defaultSpecies: species });
    const clean = {
      gene: { id: String(v.gene.id), name: v.gene.name },
      species,
      strain: cleanStrain,
      transcript_id: payload.transcript_id,
      restriction_digest: payload.restriction_digest,
      ...(cleanHomology ? { homology: cleanHomology } : {}),
      locus,
    };
    return clean;
  }
  return {
    snapshot,
    async command(input, notify = emit) {
      let previousSubmissionState;
      try {
        if (input?.message_file !== undefined && !['start', 'message'].includes(input.op))
          throw fail('message_file_requires_start_or_message');
        if (input.op === 'stop') {
          if (!threadId || !replyId) throw fail('no_known_reply');
          if (state === 'submission_unknown') throw fail('submission_unknown');
          if (stopping) return await stopping;
          if (state !== 'running') throw fail('no_running_reply');
          const stoppingReplyId = replyId;
          stopping = (async () => {
            await request('/api/v1/agent/' + threadId + '/interrupted', {
              method: 'POST',
              body: { id: stoppingReplyId },
            });
            acknowledgedStopReplyId = stoppingReplyId;
            cancelActiveStream?.();
            return (await readHistory({ duringStop: true })).result;
          })().finally(() => { stopping = null; });
          lastStop = stopping;
          return await stopping;
        }
        if (stopping) await stopping.catch(() => {});
        if (input.op === 'status') return snapshot();
        if (input.op === 'history') {
          if (!threadId || !replyId) throw fail('no_known_reply');
          return await history();
        }
        if (input.op === 'reply') {
          if (!threadId || !replyId) throw fail('no_known_reply');
          const { result, activeStream } = await readHistory();
          // 对齐网页前台：仅在已受理且服务端返回同一 related_sse_id 时接回流并等待落库。
          if (state === 'running' && activeStream) return await generate();
          return result;
        }
        if (input.op === 'skills') {
          const response = await request('/api/v1/agent/skills/list', { method: 'POST', body: {} });
          if (!Array.isArray(response.data)) throw fail('invalid_skill_list');
          return {
            ...snapshot(),
            skills: response.data.map(({ skill_id, name, description }) => ({
              skill_id,
              name,
              description,
            })),
          };
        }
        if (input.op === 'pm_transcripts') {
          const geneId = String(input.gene_id ?? input.id ?? '').trim();
          if (!NUMERIC_ID.test(geneId)) throw fail('invalid_gene_id');
          const response = await request(
            '/api/v1/agent/point_mutation/transcripts?id=' + encodeURIComponent(geneId),
          );
          if (!response?.data || !Array.isArray(response.data.transcripts))
            throw fail('invalid_pm_transcripts');
          await mkdir(out, { recursive: true });
          const file = resolve(out, `pm-transcripts-${geneId}.json`);
          await writeFile(file, JSON.stringify(response.data, null, 2) + '\n', { mode: 0o600 });
          return {
            ...snapshot(),
            gene_id: geneId,
            species: response.data.species ?? null,
            length: response.data.length ?? null,
            transcript_id: response.data.transcript_id ?? null,
            transcripts: summarizeTranscripts(response.data.transcripts),
            file,
          };
        }
        if (input.op === 'pm_homology') {
          const geneId = String(input.gene_id ?? input.id ?? '').trim();
          if (!NUMERIC_ID.test(geneId)) throw fail('invalid_gene_id');
          const response = await request(
            '/api/v1/agent/point_mutation/homology?id=' + encodeURIComponent(geneId),
          );
          if (!response?.data || typeof response.data !== 'object')
            throw fail('invalid_pm_homology');
          await mkdir(out, { recursive: true });
          const file = resolve(out, `pm-homology-${geneId}.json`);
          await writeFile(file, JSON.stringify(response.data, null, 2) + '\n', { mode: 0o600 });
          return {
            ...snapshot(),
            gene_id: geneId,
            homology: {
              id: response.data.id == null ? null : String(response.data.id),
              name: response.data.name ?? null,
              species: response.data.species == null ? null : String(response.data.species),
              length: response.data.length ?? null,
              transcript_id: response.data.transcript_id ?? null,
              transcripts: summarizeTranscripts(response.data.transcripts),
            },
            file,
          };
        }
        if (input.op === 'pm_site') {
          const geneId = String(input.gene_id ?? input.id ?? '').trim();
          const transcriptId = String(input.transcript_id ?? '').trim();
          const mouseId = String(input.related_mouse_id ?? '').trim();
          const mouseTranscriptId = String(input.related_mouse_transcript_id ?? '').trim();
          if (
            !NUMERIC_ID.test(geneId) ||
            !TRANSCRIPT_ID.test(transcriptId) ||
            !NUMERIC_ID.test(mouseId) ||
            !TRANSCRIPT_ID.test(mouseTranscriptId)
          )
            throw fail('invalid_pm_site_input');
          const data = cleanLocusList(input.data, ['9606', '10090', '10116'], {
            requireSpecies: true,
          });
          const response = await request('/api/v1/agent/point_mutation/site', {
            method: 'POST',
            body: {
              id: geneId,
              transcript_id: transcriptId,
              related_mouse_id: mouseId,
              related_mouse_transcript_id: mouseTranscriptId,
              data,
            },
          });
          if (!Array.isArray(response?.data)) throw fail('invalid_pm_site');
          return { ...snapshot(), loci: response.data };
        }
        if (!['start', 'message', 'form'].includes(input.op)) throw fail('unknown_operation');
        if (input.op === 'start' && state !== 'draft') throw fail('already_started');
        if (
          input.op !== 'start' &&
          (!threadId || !['awaiting_user', 'reply_complete', 'interrupted'].includes(state))
        )
          throw fail('not_ready_for_input');
        let body;
        if (input.op === 'form') {
          if (
            input.confirmed !== true ||
            typeof input.answer_source !== 'string' ||
            !input.answer_source.trim()
          )
            throw fail('confirmation_required');
          // Refresh current form before POST, so completed/stale forms cannot be replayed.
          await history();
          body = { type: 'point_mutation', message: await validateForm(input.payload) };
        } else {
          if (input.message_file !== undefined) {
            if (input.message !== undefined || typeof input.message_file !== 'string')
              throw fail('use_message_or_message_file');
            input = { ...input, message: await readFile(input.message_file, 'utf8') };
          }
          if (
            typeof input.message !== 'string' ||
            !input.message.trim() ||
            input.message.length > 2000
          )
            throw fail('message_length');
          let message = input.message;
          if (input.skill_id !== undefined) {
            if (typeof input.skill_id !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(input.skill_id))
              throw fail('invalid_skill_id');
            const list = await request('/api/v1/agent/skills/list', { method: 'POST', body: {} });
            const card =
              Array.isArray(list.data) && list.data.find((row) => row?.skill_id === input.skill_id);
            if (
              !card ||
              typeof card.name !== 'string' ||
              !card.name.trim() ||
              /[\[\]\r\n]/.test(card.name)
            )
              throw fail('skill_not_available');
            message += ` [${card.name}](skill://${card.skill_id})`;
            if (message.length > 2000) throw fail('message_length');
          }
          body = input.op === 'start' ? { message } : { type: 'message', message };
        }
        if (!initialized) {
          await request('/agent');
          initialized = true;
        }
        previousSubmissionState = state;
        state = 'submission_unknown';
        const response = await request(
          input.op === 'start' ? '/api/v1/agent' : '/api/v1/agent/' + threadId + '/chat',
          { method: 'POST', body },
        );
        const data = response.data;
        if (input.op === 'start' && ID.test(data?.id || '')) threadId = data.id;
        if (!threadId || !ID.test(data?.related_sse_id || '')) throw fail('missing_reply_id');
        acknowledgedStopReplyId = null;
        replyId = data.related_sse_id;
        state = 'running';
        notify({ event: 'accepted', ...snapshot() });
        return await generate();
      } catch (e) {
        if (previousSubmissionState && state === 'submission_unknown' &&
          (isRequestValidationRejection(e) || (
            e instanceof ApiError && e.kind === 'business_error' &&
            e.diagnostics.application_code === 500 &&
            ['当前 AI Agent 请求已达最大并发数，请稍后再试',
              'The AI Agent request has reached the maximum concurrency, please try again later']
              .includes(e.diagnostics.message)
          ))) state = previousSubmissionState;
        return {
          ...snapshot(),
          error: e instanceof ApiError ? errorDetail(e, input.op)
            : { kind: e.kind || 'local_error', http_status: e.http_status || null },
        };
      }
    },
  };
}

const SERVE_USAGE = '  node ai-session.mjs serve --site cn|en --out DIR [--idle-minutes 120]';
const SEND_USAGE = `  node ai-session.mjs send --out DIR JSON_COMMAND
  node ai-session.mjs send --out DIR '{"op":"start","message":"..."}'
  node ai-session.mjs send --out DIR '{"op":"message","message_file":"question.txt"}'
  Operations: start, message, status, skills, reply, history, stop, form, pm_transcripts, pm_homology, pm_site, quit`;
const USAGE = `iCyagen AI CLI (Node.js 22+)
  node ai-session.mjs --site cn|en --out DIR
${SERVE_USAGE}
${SEND_USAGE}
  Use serve --help or send --help for command details.
`;

const MAX_UNIX_SOCKET_PATH_BYTES = 103;

function shortSocketDirectory() {
  return join('/tmp', `icyagen-ai-${process.getuid()}`);
}

/** Local endpoint for one serve process. */
export function endpointFor(out) {
  const key = createHash('sha256').update(resolve(out)).digest('hex').slice(0, 16);
  if (process.platform === 'win32') return `\\\\.\\pipe\\icyagen-ai-${key}`;
  const name = `icyagen-ai-${key}.sock`;
  const requested = join(tmpdir(), name);
  return isAbsolute(requested) && Buffer.byteLength(requested) <= MAX_UNIX_SOCKET_PATH_BYTES
    ? requested
    : join(shortSocketDirectory(), name);
}

async function ensureSocketDirectory(endpoint) {
  if (process.platform === 'win32' || dirname(endpoint) !== shortSocketDirectory()) return;
  const folder = dirname(endpoint);
  try {
    await mkdir(folder, { mode: 0o700 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const stats = await lstat(folder);
  if (!stats.isDirectory() || stats.uid !== process.getuid() || (stats.mode & 0o777) !== 0o700)
    throw fail('session_socket_directory_unavailable');
}

function matchesSessionEndpoint(endpoint, expected) {
  if (typeof endpoint !== 'string') return false;
  if (process.platform === 'win32') return endpoint === expected;
  return isAbsolute(endpoint) && !endpoint.includes('\0') &&
    Buffer.byteLength(endpoint) <= MAX_UNIX_SOCKET_PATH_BYTES &&
    basename(endpoint) === basename(expected);
}

async function readSessionEndpoint(directory) {
  try {
    const out = await realpath(directory);
    const record = JSON.parse(await readFile(join(out, 'session.json'), 'utf8'));
    const expected = endpointFor(out);
    if (!Object.hasOwn(SITES, record?.site) || !matchesSessionEndpoint(record?.endpoint, expected))
      throw fail('invalid_session_manifest');
    return record.endpoint;
  } catch (error) {
    if (error.code === 'ENOENT') throw fail('session_not_running');
    throw fail('invalid_session_manifest');
  }
}

/** Relative message files belong to the caller's directory, not the server's. */
export function normalizeCommand(input, cwd = process.cwd()) {
  if (input && typeof input === 'object' && typeof input.message_file === 'string')
    return { ...input, message_file: resolve(cwd, input.message_file) };
  return input;
}

function processHasExited(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return error.code === 'ESRCH';
  }
}

function endpointHasNoListener(endpoint) {
  return new Promise((done) => {
    const probe = createConnection(endpoint);
    probe.once('connect', () => {
      probe.destroy();
      done(false);
    });
    probe.once('error', (error) => {
      probe.destroy();
      done(['ENOENT', 'ECONNREFUSED'].includes(error.code));
    });
  });
}

async function withStartupLock(out, start) {
  const lock = join(out, '.session-starting');
  const candidate = await mkdtemp(join(out, '.session-starting-'));
  const owner = `${process.pid}-${randomBytes(8).toString('hex')}`;
  const expectedOwner = /^(\d+)-[A-Za-z0-9_-]+$/;
  const accessDenied = (error) => ['EACCES', 'EPERM'].includes(error.code);
  const readOwners = () => readdir(lock).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  // A populated directory is published atomically. Only its unique owner can be retired.
  const removeEmpty = () => rmdir(lock).catch(async (error) => {
    if (['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) return;
    if (accessDenied(error) && (await readOwners())?.length) return;
    throw error;
  });
  let acquired = false;
  try {
    await mkdir(join(candidate, owner));
    for (let retried = false; !acquired; retried = true) {
      try {
        await rename(candidate, lock);
        acquired = true;
      } catch (error) {
        if (!['EEXIST', 'ENOTEMPTY'].includes(error.code) && !accessDenied(error)) throw error;
        const owners = await readOwners();
        // Windows may report contention as access denied. Confirm the destination exists first.
        if (accessDenied(error) && (owners === null || (retried && !owners.length))) throw error;
        if (retried) throw fail('session_endpoint_in_use');
        if (owners?.length) {
          const match = expectedOwner.exec(owners[0]);
          if (owners.length !== 1 || !match || !processHasExited(Number(match[1])))
            throw fail('session_endpoint_in_use');
          await rm(join(lock, owners[0]), { force: true, recursive: true });
        }
        await removeEmpty();
      }
    }
    return await start(join(lock, owner));
  } finally {
    if (acquired) {
      await rm(join(lock, owner), { force: true, recursive: true });
      await removeEmpty();
    } else {
      await rm(candidate, { force: true, recursive: true });
    }
  }
}

/**
 * Serve one in-memory session to local clients, one JSON command per connection.
 * Commands run in order except stop, which can interrupt an active reply.
 */
export async function serveSession({
  session,
  endpoint,
  out,
  site,
  idleMs = 120 * 60000,
  emit = () => {},
  handleSignals = false,
  onReady = () => {},
}) {
  let queue = Promise.resolve();
  let timer;
  let pending = 0;
  let started = false;
  let closing = false;
  let ownsManifest = false;
  const manifest = join(out, 'session.json');
  const sockets = new Set();
  const signals = ['SIGINT', 'SIGTERM'];
  const { promise: stopped, resolve: finish } = Promise.withResolvers();

  async function close(reason) {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    for (const signal of signals) process.removeListener(signal, onSignal);
    try {
      if (ownsManifest) await rm(manifest, { force: true });
    } catch {
      emit({ event: 'cleanup_failed', error: { kind: 'session_manifest_cleanup_failed' } });
    } finally {
      server.close();
      for (const socket of sockets) socket.end();
      if (sockets.size) {
        const forceClose = setTimeout(() => {
          for (const socket of sockets) socket.destroy();
        }, 500);
        forceClose.unref?.();
      }
      if (started) emit({ event: 'stopped', reason });
      finish(reason);
    }
  }
  const onSignal = () => void close('signal');
  function arm() {
    clearTimeout(timer);
    if (started && !closing && pending === 0) {
      timer = setTimeout(() => void close('idle_timeout'), idleMs);
      timer.unref?.();
    }
  }
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('error', () => {});
    socket.once('close', () => sockets.delete(socket));
    const reply = (value) => socket.write(JSON.stringify(value) + '\n');
    const reader = createInterface({ input: socket, crlfDelay: Infinity });
    reader.on('error', () => {});
    reader.once('line', (line) => {
      pending++;
      clearTimeout(timer);
      const execute = async () => {
        try {
          if (closing || !started) {
            reply({ error: { kind: closing ? 'session_closing' : 'session_starting' } });
            return;
          }
          let input;
          try {
            input = JSON.parse(line);
          } catch {
            reply({ error: { kind: 'invalid_command_json' } });
            return;
          }
          if (input?.op === 'quit') {
            reply({ ...session.snapshot(), event: 'quit' });
            await close('quit');
          } else if (!input || typeof input !== 'object') {
            reply({ error: { kind: 'invalid_command' } });
          } else {
            reply(await session.command(input, reply));
          }
        } catch {
          reply({ error: { kind: 'local_error' } });
        } finally {
          socket.end();
          pending--;
          arm();
        }
      };
      let immediate = false;
      try {
        immediate = JSON.parse(line)?.op === 'stop';
      } catch {
        immediate = false;
      }
      if (immediate) void execute();
      else queue = queue.then(execute);
    });
  });
  await mkdir(out, { recursive: true });
  const listen = () =>
    new Promise((ready, reject) => {
      server.once('error', reject);
      server.listen(endpoint, () => {
        server.removeListener('error', reject);
        ready();
      });
    });
  try {
    await ensureSocketDirectory(endpoint);
    await withStartupLock(out, async (startup) => {
      const previous = await readFile(manifest, 'utf8').catch((error) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (previous !== null) {
        let record;
        try {
          record = JSON.parse(previous);
        } catch {
          throw fail('session_endpoint_in_use');
        }
        if (!matchesSessionEndpoint(record?.endpoint, endpoint) || !processHasExited(record.pid) ||
          !(await endpointHasNoListener(record.endpoint)))
          throw fail('session_endpoint_in_use');
      }
      try {
        await listen();
      } catch (error) {
        if (process.platform === 'win32' || error.code !== 'EADDRINUSE') throw error;
        const existing = await lstat(endpoint);
        if (!existing.isSocket() || !(await endpointHasNoListener(endpoint))) throw error;
        await rm(endpoint);
        await listen();
      }
      if (process.platform !== 'win32') await chmod(endpoint, 0o600);
      const stagedManifest = join(startup, 'session.json');
      await writeFile(stagedManifest, JSON.stringify({
        endpoint, site, pid: process.pid, started_at: new Date().toISOString(),
      }, null, 2) + '\n', { mode: 0o600 });
      await rename(stagedManifest, manifest);
      ownsManifest = true;
    });
  } catch (error) {
    if (server.listening) await close('startup_failed');
    if (['EADDRINUSE', 'EEXIST', 'ENOTEMPTY'].includes(error.code))
      throw fail('session_endpoint_in_use');
    throw error;
  }
  if (handleSignals)
    for (const signal of signals) process.once(signal, onSignal);
  started = true;
  arm();
  onReady();
  return stopped;
}

/** Send one command to a running serve process; resolves with every line it answered. */
export async function sendCommand(endpoint, input, onLine = () => {}) {
  return new Promise((done, reject) => {
    const lines = [];
    const socket = createConnection(endpoint);
    socket.once('error', (e) => {
      const unavailable = ['ENOENT', 'ECONNREFUSED'].includes(e.code);
      const kind = lines.at(-1)?.event === 'accepted' ? 'response_interrupted'
        : unavailable ? 'session_not_running' : 'local_transport';
      reject(fail(kind));
    });
    socket.once('close', () => {
      if (!lines.length || lines.at(-1)?.event === 'accepted') reject(fail('response_interrupted'));
      else done(lines);
    });
    socket.once('connect', () => {
      const reader = createInterface({ input: socket, crlfDelay: Infinity });
      reader.on('error', () => {});
      reader.on('line', (line) => {
        let value;
        try {
          value = JSON.parse(line);
        } catch {
          value = { error: { kind: 'invalid_server_line' } };
        }
        lines.push(value);
        onLine(value);
      });
      socket.write(JSON.stringify(input) + '\n');
    });
  });
}

function options(args, allowed) {
  const result = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !allowed.includes(key) || Object.hasOwn(result, key)) return null;
    if (!args[i + 1] || args[i + 1].startsWith('--')) return null;
    result[key] = args[++i];
  }
  return result;
}

async function main() {
  const args = process.argv.slice(2);
  const emit = (value) => process.stdout.write(JSON.stringify(value) + '\n');
  if (args.length === 1 && ['-h', '--help', 'help'].includes(args[0])) {
    process.stdout.write(USAGE);
    return;
  }
  if (args.length === 2 && ['serve', 'send'].includes(args[0]) && ['-h', '--help'].includes(args[1])) {
    const help = args[0] === 'serve'
      ? `${SERVE_USAGE}\nStarts one anonymous session. Keep it running between messages.\n`
      : `${SEND_USAGE}\nUse the directory recorded by serve for this conversation.\n`;
    process.stdout.write(help);
    return;
  }
  const usage = () => {
    process.stderr.write(USAGE);
    process.exitCode = 1;
  };
  if (args[0] === 'send') {
    const opts = options(args.slice(1, 3), ['out']);
    if (!opts?.out || args.length !== 4) return usage();
    let input;
    try {
      input = normalizeCommand(JSON.parse(args[3]));
    } catch {
      emit({ error: { kind: 'invalid_command_json' } });
      return void (process.exitCode = 1);
    }
    try {
      const endpoint = await readSessionEndpoint(opts.out);
      const lines = await sendCommand(endpoint, input, emit);
      const result = lines.at(-1);
      const op = input?.op;
      const readOnlyOps = ['status', 'skills', 'pm_transcripts', 'pm_homology', 'pm_site', 'quit'];
      if (
        result.error ||
        result.history_error ||
        (op === 'stop' && result.state !== 'interrupted') ||
        (!readOnlyOps.includes(op) && op !== 'stop' && result.state !== 'reply_complete')
      )
        process.exitCode = 2;
    } catch (e) {
      emit({ error: { kind: e.kind || 'local_transport' } });
      process.exitCode = 1;
    }
    return;
  }
  const serving = args[0] === 'serve';
  const opts = options(serving ? args.slice(1) : args, ['site', 'out', ...(serving ? ['idle-minutes'] : [])]);
  const minutes = Number(opts?.['idle-minutes'] ?? 120);
  if (!opts?.site || !opts.out || !Object.hasOwn(SITES, opts.site) || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
    return usage();
  let out = resolve(opts.out);
  if (serving) {
    await mkdir(out, { recursive: true });
    out = await realpath(out);
  }
  const session = createAiSession({
    request: createAnonymousTransport({ origin: SITES[opts.site] }),
    out,
    emit,
  });
  if (serving) {
    const endpoint = endpointFor(out);
    try {
      await serveSession({
        session,
        endpoint,
        out,
        site: opts.site,
        idleMs: minutes * 60000,
        emit,
        handleSignals: true,
        onReady: () =>
          emit({
            event: 'ready',
            mode: 'serve',
            identity: 'new_anonymous_in_memory',
            restart_resumes_identity: false,
          }),
      });
    } catch (error) {
      emit({ error: { kind: error.kind || 'local_error' } });
      process.exitCode = 1;
    }
    return;
  }
  emit({ event: 'ready', identity: 'new_anonymous_in_memory', restart_resumes_identity: false });
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    let input;
    try {
      input = JSON.parse(line);
    } catch {
      emit({ error: { kind: 'invalid_command_json' } });
      continue;
    }
    if (input?.op === 'quit') break;
    if (!input || typeof input !== 'object') {
      emit({ error: { kind: 'invalid_command' } });
      continue;
    }
    emit(await session.command(input));
  }
}
if (process.argv[1]) {
  const entry = resolve(process.argv[1]);
  const realEntry = await realpath(entry).catch(() => entry);
  if (import.meta.url === pathToFileURL(realEntry).href || import.meta.url === pathToFileURL(entry).href)
    await main();
}
