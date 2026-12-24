// AAV capsid viability predictor input validation and result verification (AAV2 / AAV9).
export const AAV_SEROTYPES = Object.freeze(['aav2', 'aav9']);
export const AAV_WT_REFERENCE = Object.freeze({ aav2: 1.13, aav9: 1.02 });
export const AAV_MAX_SEQUENCES = 20;

const AAV_MIN_LENGTH = 21;
const AAV_MAX_LENGTH = 30;
const AAV_ALPHABET = /^[ATCG]+$/;

export function aavWtReference(serotype) {
  const key = typeof serotype === 'string' ? serotype.trim().toLowerCase() : '';
  return Object.hasOwn(AAV_WT_REFERENCE, key)
    ? { name: 'AAV WT', serotype: key, score: AAV_WT_REFERENCE[key] }
    : null;
}

/** Parse FASTA text following the website's line-based rules (skip # comments, auto-name blanks). */
export function parseAavFasta(text) {
  if (typeof text !== 'string' || !text.trim())
    throw new Error('Expected nonempty FASTA text for AAV viability prediction');
  const entries = [];
  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('>')) {
      if (current) entries.push(current);
      current = { name: line.slice(1).trim(), sequence: '' };
    } else {
      if (!current) current = { name: '', sequence: '' };
      current.sequence += line;
    }
  }
  if (current) entries.push(current);
  const usedNames = new Set(entries.map((entry) => entry.name).filter(Boolean));
  let autoIndex = 1;
  return entries.map((entry) => {
    if (entry.name) return entry;
    while (usedNames.has(`sequence ${autoIndex}`)) autoIndex++;
    const name = `sequence ${autoIndex++}`;
    usedNames.add(name);
    return { name, sequence: entry.sequence };
  });
}

export function prepareAav(document, { forResume = false } = {}) {
  if (!document || typeof document !== 'object' || Array.isArray(document))
    throw new Error('Expected an AAV viability input object');
  const serotype = typeof document.serotype === 'string' ? document.serotype.trim().toLowerCase() : '';
  if (!AAV_SEROTYPES.includes(serotype))
    throw new Error('Specify AAV serotype aav2 or aav9');
  const hasInputs = document.inputs !== undefined;
  const hasFasta = document.fasta !== undefined;
  if (hasInputs === hasFasta)
    throw new Error('Specify either inputs array or fasta text for AAV viability prediction');
  const rawEntries = hasFasta ? parseAavFasta(document.fasta) : document.inputs;
  if (!Array.isArray(rawEntries) || !rawEntries.length)
    throw new Error('Specify 1 to 20 sequences for AAV viability prediction');
  if (rawEntries.length > AAV_MAX_SEQUENCES)
    throw new Error(
      `Specify at most ${AAV_MAX_SEQUENCES} sequences per AAV task (the server truncates beyond ${AAV_MAX_SEQUENCES}); split into batches`,
    );

  const names = new Set();
  const members = [];
  const data = rawEntries.map((input, index) => {
    const inputIndex = index + 1;
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 200 || /[\r\n,]/.test(name) || names.has(name))
      throw new Error(
        `Sequence ${inputIndex} must have a unique single-line name (1 to 200 chars, no commas)`,
      );
    if (!forResume && /^[#>]/.test(name))
      throw new Error(`Sequence ${inputIndex} name must not start with # or >`);
    const sequence = typeof input?.sequence === 'string' ? input.sequence.replace(/\s/g, '') : '';
    const normalized = sequence.toUpperCase();
    if (!normalized) throw new Error(`Sequence ${inputIndex} is empty`);
    if (!AAV_ALPHABET.test(normalized))
      throw new Error(`Sequence ${inputIndex} must contain only A, T, C, G DNA bases`);
    if (normalized.length < AAV_MIN_LENGTH || normalized.length > AAV_MAX_LENGTH)
      throw new Error(
        `Sequence ${inputIndex} length must be ${AAV_MIN_LENGTH} to ${AAV_MAX_LENGTH} nt`,
      );
    if (normalized.length % 3 !== 0)
      throw new Error(`Sequence ${inputIndex} length must be a multiple of 3`);
    names.add(name);
    members.push({ input_index: inputIndex, label: name });
    return {
      name,
      status: 'SUCCESS',
      message: '',
      sequence: normalized,
    };
  });
  const raw_inputs = rawEntries.map((input) => ({ name: input.name, sequence: input.sequence }));
  return {
    tool: 'aav-viability',
    tasks: [
      {
        batch: 1,
        members,
        raw_inputs,
        payload: { inputs: [{ serotype, data }] },
        status: 'pending',
      },
    ],
  };
}

export function aavArgumentsMatch(payload, actual) {
  const expected = payload?.inputs?.[0];
  const received = actual?.inputs?.[0];
  return (
    Array.isArray(actual?.inputs) &&
    actual.inputs.length === 1 &&
    Boolean(expected) &&
    String(received?.serotype || '').trim().toLowerCase() === expected.serotype &&
    Array.isArray(received?.data) &&
    received.data.length === expected.data.length &&
    expected.data.every(
      ({ name, sequence }, index) =>
        received.data[index]?.name === name &&
        String(received.data[index]?.sequence || '').trim().toUpperCase() === sequence,
    )
  );
}

export function completeAavResult(result, input) {
  if (!Array.isArray(result) || result.length !== 1 || !input) return false;
  const rows = result[0]?.data;
  const expectedInputs = Array.isArray(input.data)
    ? input.data.filter(
        (row) => row?.status !== 'ERROR' && typeof row?.sequence === 'string' && row.sequence.trim(),
      )
    : [];
  if (!expectedInputs.length || !Array.isArray(rows) || rows.length !== expectedInputs.length)
    return false;
  const expected = new Map(
    expectedInputs.map((row) => [row?.name, row.sequence.trim().toUpperCase()]),
  );
  if (expected.size !== expectedInputs.length) return false;
  return rows.every((row) => {
    const original = expected.get(row?.name);
    return (
      typeof original === 'string' &&
      typeof row?.sequence === 'string' &&
      row.sequence.trim().toUpperCase() === original &&
      typeof row?.score === 'number' &&
      Number.isFinite(row.score) &&
      Number.isSafeInteger(row?.rank) &&
      row.rank >= 1 &&
      expected.delete(row.name)
    );
  });
}
