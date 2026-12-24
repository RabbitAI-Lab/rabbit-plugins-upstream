// Pure, dependency-free observers. No network requests, authentication or submissions.
const FORM = 'POINT_MUTATION_PARAMETER_REFINEMENT';
const statusOf = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const scalar = (value) => ['string', 'number', 'boolean'].includes(typeof value);
function pick(value, keys) {
  return Object.fromEntries(
    keys.filter((key) => scalar(value?.[key])).map((key) => [key, value[key]]),
  );
}
function formData(value = {}) {
  const result = pick(value, ['species', 'strain', 'transcript_id', 'restriction_digest']);
  if (value.gene) result.gene = pick(value.gene, ['id', 'name', 'species']);
  if (Array.isArray(value.locus))
    result.locus = value.locus.map((item) => ({
      ...pick(item, [
        'type',
        'species',
        'site',
        'origin_aa',
        'target_aa',
        'origin_codon',
        'target_codon',
        'base',
        'origin_base',
        'target_base',
      ]),
      ...(item?.range ? { range: pick(item.range, ['start', 'end']) } : {}),
    }));
  if (value.homology)
    result.homology = {
      ...pick(value.homology, ['visible']),
      ...formData({ ...value.homology, homology: undefined }),
    };
  // Transcript choices are useful; embedded sequences and arbitrary response keys are excluded.
  if (Array.isArray(value.transcript_data?.transcripts))
    result.transcripts = value.transcript_data.transcripts.map((item) => ({
      ...pick(item, ['id', 'tag', 'name', 'aa_length', 'length']),
      ...(item?.tag && typeof item.tag === 'object'
        ? { tag: pick(item.tag, ['type', 'name']) }
        : {}),
    }));
  return result;
}

/** Project only the requested reply from a same-thread public history response.
 * Caller binds threadId to the observed URL/request; this function cannot authenticate it.
 * Output is an observation, never a ready-to-submit form payload.
 */
export function projectAiReply(envelope, { threadId, replyId } = {}) {
  if (!threadId || !replyId) throw new Error('Known threadId and replyId required');
  if (envelope?.code !== 200 || !Array.isArray(envelope.data?.data))
    throw new Error('AI history schema changed');
  const rows = envelope.data.data.filter(
    (row) => row?.role === 'agent' && String(row.id) === String(replyId),
  );
  const messages = rows
    .filter(
      (row) =>
        row.message !== FORM &&
        typeof row.message === 'string' &&
        statusOf(row.status) !== 'thinking',
    )
    .map((row) => ({ text: row.message, status: statusOf(row.status) }));
  const forms = rows
    .filter((row) => row.message === FORM)
    .map((row) => ({
      type: 'point_mutation',
      status: statusOf(row.status),
      values: formData(row.data),
    }));
  const statuses = rows.map((row) => statusOf(row.status));
  let state = 'needs_review';
  if (statuses.includes('error')) state = 'failed';
  else if (
    String(envelope.data.related_sse_id || '') === String(replyId) ||
    statuses.some((s) => ['running', 'thinking'].includes(s))
  )
    state = 'running';
  else if (forms.some((form) => form.status === 'interrupted')) state = 'awaiting_user';
  else if (statuses.includes('interrupted')) state = 'interrupted';
  else if (
    messages.some((message) => message.text.trim()) &&
    statuses.every((s) => s === 'success')
  )
    state = 'reply_complete';
  return { thread_id: String(threadId), reply_id: String(replyId), state, messages, forms };
}

/** Observe a passive copy of the public response stream for ONE known reply.
 * Text is provisional; success/EOF never establishes business completion.
 * Accepts UTF-8 Uint8Array chunks OR decoded strings, not a mixture.
 */
export function createAiStreamObserver() {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '',
    lines = [],
    frameStatus = '',
    state = 'observing',
    text = '';
  let ended = false,
    invalid = 0,
    mode;
  const snapshot = () => ({ text, state, ended, invalid_events: invalid, requires_history: true });
  function mark(value) {
    const s = statusOf(value);
    if (s === 'error') state = 'failed';
    else if (s === 'interrupted' && state !== 'failed') state = 'interrupted';
    else if (s === 'success' && !['failed', 'interrupted'].includes(state))
      state = 'awaiting_history';
  }
  function payload(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      invalid++;
      return;
    }
    const s = statusOf(value.status) || frameStatus;
    mark(s);
    if (
      s === 'running' &&
      typeof value.message === 'string' &&
      !['failed', 'interrupted'].includes(state)
    )
      text += value.message;
    // Progress, hidden reasoning, raw parameter payloads and error details are not exported.
  }
  function flush() {
    if (lines.length) {
      try {
        payload(JSON.parse(lines.join('\n')));
      } catch {
        // The site's public stream can put independently encoded JSON data lines in one frame.
        for (const line of lines) {
          try {
            payload(JSON.parse(line));
          } catch {
            invalid++;
          }
        }
      }
    }
    lines = [];
    frameStatus = '';
  }
  function line(value) {
    if (!value) {
      flush();
      return;
    }
    if (value.startsWith('status:')) {
      flush();
      frameStatus = statusOf(value.slice(7));
      mark(frameStatus);
    } else if (value.startsWith('data:')) lines.push(value.slice(5).replace(/^ /, ''));
  }
  function drain(final) {
    for (;;) {
      const found = /\r\n|\r|\n/.exec(buffer);
      if (!found || (!final && found[0] === '\r' && found.index === buffer.length - 1)) break;
      const before = buffer.slice(0, found.index);
      buffer = buffer.slice(found.index + found[0].length);
      line(before);
    }
    if (final) {
      if (buffer) line(buffer);
      buffer = '';
      flush();
    }
  }
  return {
    push(chunk) {
      if (ended) throw new Error('Observer already ended');
      const nextMode =
        typeof chunk === 'string' ? 'text' : chunk instanceof Uint8Array ? 'bytes' : '';
      if (!nextMode || (mode && mode !== nextMode))
        throw new Error('Use strings or UTF-8 bytes consistently');
      mode = nextMode;
      try {
        buffer += mode === 'text' ? chunk : decoder.decode(chunk, { stream: true });
      } catch {
        invalid++;
        ended = true;
        if (!['failed', 'interrupted'].includes(state)) state = 'incomplete';
        buffer = '';
        lines = [];
        return snapshot();
      }
      drain(false);
      return snapshot();
    },
    finish() {
      if (!ended) {
        try {
          if (mode === 'bytes') buffer += decoder.decode();
        } catch {
          invalid++;
          if (!['failed', 'interrupted'].includes(state)) state = 'incomplete';
          buffer = '';
          lines = [];
        }
        drain(true);
        ended = true;
        if (state === 'observing') state = 'incomplete';
      }
      return snapshot();
    },
    snapshot,
  };
}
