import { readTranscripts, readTranscriptStructure } from './api.mjs';

const SEQUENCE_RULES = {
  nucleotide: { alphabet: /^[ACGTU]+$/i, maxLength: 90000 },
  amino_acid: { alphabet: /^[ARNDCQEGHILKMFPSTWYVX]+\*?$/i, maxLength: 30000 },
};

const DB_SEQ_TYPES = {
  nucleotide: ['mRNA', 'CDS', 'pre-mRNA'],
  amino_acid: ['protein'],
};

const REGION_RE = /^(?:all|(?:exon|intron)_[1-9]\d*)$/;

function validateDatabaseMeta(input, type, inputIndex) {
  const geneId = String(input?.gene_id ?? '').trim();
  const transcriptId = String(input?.transcript_id ?? '').trim();
  const sequenceType = String(input?.sequence_type ?? '').trim();
  const region = input?.region === undefined || input?.region === '' ? 'all' : String(input.region).trim();
  if (!/^\d+$/.test(geneId))
    throw new Error(`Sequence ${inputIndex} (database) requires numeric gene_id`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(transcriptId))
    throw new Error(`Sequence ${inputIndex} (database) requires exact transcript_id`);
  if (!DB_SEQ_TYPES[type].includes(sequenceType))
    throw new Error(
      `Sequence ${inputIndex} (database) sequence_type for ${type} must be ${DB_SEQ_TYPES[type].join(', ')}`,
    );
  if (!REGION_RE.test(region) || (sequenceType !== 'pre-mRNA' && region !== 'all'))
    throw new Error(
      `Sequence ${inputIndex} (database) region must be "all" (or exon_N/intron_N for pre-mRNA)`,
    );
  const defaultName = `${geneId}_${transcriptId}_${sequenceType}${region === 'all' ? '' : `_${region}`}`;
  return { geneId, transcriptId, sequenceType, region, defaultName };
}

function findTranscriptExons(data, transcriptId) {
  for (const group of Array.isArray(data?.transcripts) ? data.transcripts : []) {
    for (const item of Array.isArray(group?.data) ? group.data : []) {
      if (item?.id === transcriptId) return item;
    }
  }
  return null;
}

function slicePreMrnaRegion(fullSequence, rawExons, region, transcriptId) {
  if (!Array.isArray(rawExons) || !rawExons.length)
    throw new Error(`No exon coordinates found for transcript ${transcriptId}`);
  if (
    !rawExons.every(
      (pair) =>
        Array.isArray(pair) &&
        Number.isSafeInteger(pair[0]) &&
        Number.isSafeInteger(pair[1]) &&
        pair[0] >= 1 &&
        pair[1] >= pair[0],
    )
  )
    throw new Error(`Invalid exon coordinates for transcript ${transcriptId}`);
  const exons = [...rawExons].sort((a, b) => a[0] - b[0]);
  const match = /^(exon|intron)_([1-9]\d*)$/.exec(region);
  if (!match) throw new Error(`Invalid region ${region}`);
  const kind = match[1];
  const index = Number(match[2]);
  let start, end;
  if (kind === 'exon') {
    if (index > exons.length)
      throw new Error(`Region ${region} exceeds exon count (${exons.length}) for ${transcriptId}`);
    [start, end] = exons[index - 1];
  } else {
    const introns = exons.slice(1).map(([nextStart], i) => [exons[i][1] + 1, nextStart - 1])
      .filter(([intronStart, intronEnd]) => intronEnd >= intronStart);
    if (index > introns.length)
      throw new Error(`Region ${region} exceeds intron count (${introns.length}) for ${transcriptId}`);
    [start, end] = introns[index - 1];
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end > fullSequence.length)
    throw new Error(`Region ${region} coordinates [${start}, ${end}] invalid for ${transcriptId}`);
  return fullSequence.slice(start - 1, end);
}

/** Validate database alignment entries and fetch omitted sequences via public read-only endpoints. */
export async function resolveAlignmentInputs(client, document, savedRows) {
  const { type, inputs } = document ?? {};
  if (!Object.hasOwn(SEQUENCE_RULES, type) || !Array.isArray(inputs))
    return { document, lookups: [] };
  if (inputs.length < 2 || inputs.length > 10)
    throw new Error('Specify 2 to 10 sequences for one alignment');
  const needsSequence = (input) =>
    input?.type === 'database' &&
    (input.sequence === undefined || (typeof input.sequence === 'string' && !input.sequence.trim()));
  if (!inputs.some(input => input?.type === 'database')) return { document, lookups: [] };

  // Resuming is tied to the submitted sequences even if the database has since changed.
  if (savedRows !== undefined) {
    return {
      document: {
        ...document,
        inputs: inputs.map((input, index) => {
          if (!needsSequence(input)) return input;
          const row = savedRows[index];
          if (row?.type !== 'database' || typeof row.sequence !== 'string' || !row.sequence)
            throw new Error('Resume inputs changed or original database sequence is missing');
          return { ...input, sequence: row.sequence };
        }),
      },
      lookups: [],
    };
  }

  const transcriptListCache = new Map();
  const toolTranscriptCache = new Map();
  const resolvedInputs = [];
  const lookups = [];
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    const inputIndex = i + 1;
    if (input?.type !== 'database') {
      resolvedInputs.push(input);
      continue;
    }
    const { geneId, transcriptId, sequenceType, region, defaultName } = validateDatabaseMeta(
      input,
      type,
      inputIndex,
    );
    if (!transcriptListCache.has(geneId))
      transcriptListCache.set(geneId, await readTranscripts(client, geneId));
    const list = transcriptListCache.get(geneId);
    if (!list.data.data.some((row) => row.id === transcriptId))
      throw new Error(`Transcript ${transcriptId} not found for gene ${geneId}`);
    if (!needsSequence(input)) {
      resolvedInputs.push(input);
      lookups.push({ input_index: inputIndex, transcript_source: list.source });
      continue;
    }

    let sequence = '';
    let sequenceSource, coordinateSource;
    if (sequenceType === 'pre-mRNA' && region !== 'all') {
      if (!toolTranscriptCache.has(geneId))
        toolTranscriptCache.set(geneId, await readTranscriptStructure(client, geneId));
      const structure = toolTranscriptCache.get(geneId);
      const geneData = structure.data;
      const tx = findTranscriptExons(geneData, transcriptId);
      if (!tx) throw new Error(`Transcript ${transcriptId} exon structure unavailable for gene ${geneId}`);
      let fullSeq = typeof geneData?.sequence === 'string' ? geneData.sequence : '';
      coordinateSource = structure.source;
      sequenceSource = structure.source;
      if (!fullSeq) {
        const seqResp = await client.request('GET', '/api/v1/sequence', undefined, {
          gene_id: geneId,
          transcript_id: transcriptId,
          type: 'pre-mRNA',
        });
        fullSeq = typeof seqResp.data?.sequence === 'string' ? seqResp.data.sequence : '';
        sequenceSource = seqResp.source;
      }
      if (!fullSeq) throw new Error(`Sequence ${inputIndex} (database) pre-mRNA sequence unavailable`);
      sequence = slicePreMrnaRegion(fullSeq, tx.exons, region, transcriptId);
    } else {
      const seqResp = await client.request('GET', '/api/v1/sequence', undefined, {
        gene_id: geneId,
        transcript_id: transcriptId,
        type: sequenceType,
      });
      sequence = typeof seqResp.data?.sequence === 'string' ? seqResp.data.sequence : '';
      sequenceSource = seqResp.source;
      if (!sequence)
        throw new Error(`Sequence ${inputIndex} (database) returned empty ${sequenceType} sequence`);
    }
    const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : defaultName;
    resolvedInputs.push({
      ...input,
      type: 'database',
      name,
      gene_id: geneId,
      transcript_id: transcriptId,
      sequence_type: sequenceType,
      region,
      sequence,
    });
    lookups.push({
      input_index: inputIndex,
      transcript_source: list.source,
      sequence_source: sequenceSource,
      ...(coordinateSource ? { coordinate_source: coordinateSource } : {}),
    });
  }
  return { document: { ...document, inputs: resolvedInputs }, lookups };
}

export function prepareAlignment(document) {
  const { type, inputs } = document ?? {};
  const rules = Object.hasOwn(SEQUENCE_RULES, type) && SEQUENCE_RULES[type];
  if (!rules) throw new Error('Specify alignment type nucleotide or amino_acid');
  if (!Array.isArray(inputs) || inputs.length < 2 || inputs.length > 10)
    throw new Error('Specify 2 to 10 sequences for one alignment');

  const names = new Set();
  const members = [];
  const data = inputs.map((input, index) => {
    const inputIndex = index + 1;
    const kind = input?.type === undefined ? 'custom' : input.type;
    if (!['custom', 'database'].includes(kind))
      throw new Error(`Sequence ${inputIndex} type must be custom or database`);
    let dbMeta = null;
    if (kind === 'database') dbMeta = validateDatabaseMeta(input, type, inputIndex);
    const name =
      typeof input?.name === 'string' && input.name.trim()
        ? input.name.trim()
        : dbMeta?.defaultName ?? '';
    if (!name || name.length > 200 || /[\r\n]/.test(name) || names.has(name))
      throw new Error(
        `Sequence ${inputIndex} must have a unique single-line name of 1 to 200 characters`,
      );
    const sequence = typeof input?.sequence === 'string' ? input.sequence.replace(/\s/g, '') : '';
    if (!sequence) {
      throw new Error(
        kind === 'database'
          ? `Sequence ${inputIndex} (database) is missing sequence; provide sequence or submit via tools to fetch automatically`
          : `Sequence ${inputIndex} has invalid characters or length for ${type}`,
      );
    }
    if (sequence.length > rules.maxLength || !rules.alphabet.test(sequence))
      throw new Error(`Sequence ${inputIndex} has invalid characters or length for ${type}`);
    names.add(name);
    members.push({ input_index: inputIndex, label: name });
    const normalized = sequence.toUpperCase();
    const cleanedSequence =
      type === 'nucleotide' ? normalized.replaceAll('U', 'T') : normalized.replace(/\*$/, '');
    if (kind === 'database') {
      return {
        type: 'database',
        name,
        region: dbMeta.region,
        gene_id: dbMeta.geneId,
        transcript_id: dbMeta.transcriptId,
        sequence_type: dbMeta.sequenceType,
        sequence: cleanedSequence,
      };
    }
    return {
      type: 'custom',
      name,
      status: 'SUCCESS',
      message: '',
      sequence: cleanedSequence,
    };
  });
  const raw_inputs = inputs.map((input, index) =>
    data[index].type === 'database'
      ? {
          type: 'database',
          name: input.name ?? data[index].name,
          gene_id: data[index].gene_id,
          transcript_id: data[index].transcript_id,
          sequence_type: data[index].sequence_type,
          region: data[index].region,
          sequence: input.sequence,
        }
      : { name: input.name, sequence: input.sequence },
  );
  return {
    tool: 'sequence-alignment',
    tasks: [
      {
        batch: 1,
        members,
        raw_inputs,
        payload: { inputs: [{ type, data }] },
        status: 'pending',
      },
    ],
  };
}

export function alignmentArgumentsMatch(payload, actual) {
  const expected = payload.inputs[0];
  const received = actual?.inputs?.[0];
  return (
    Array.isArray(actual?.inputs) &&
    actual.inputs.length === 1 &&
    expected.type === received?.type &&
    Array.isArray(received.data) &&
    received.data.length === expected.data.length &&
    expected.data.every((item, index) => {
      const got = received.data[index];
      if (got?.name !== item.name || got?.sequence !== item.sequence) return false;
      if (item.type === 'database') {
        if (got?.type && got.type !== 'database') return false;
        if (String(got?.gene_id ?? '') !== item.gene_id) return false;
        if (got?.transcript_id !== item.transcript_id) return false;
        if (got?.sequence_type !== item.sequence_type) return false;
        if (got?.region !== undefined && got.region !== item.region) return false;
      }
      return true;
    })
  );
}

export function completeAlignmentResult(result, input) {
  if (!Array.isArray(result) || result.length !== 1 || !input) return false;
  const group = result[0];
  const rows = group?.data;
  if (
    !Array.isArray(input.data) ||
    input.data.length < 2 ||
    !Array.isArray(rows) ||
    rows.length !== input.data.length
  )
    return false;
  const expected = new Map(input.data.map((row) => [row?.name, row]));
  const width = rows[0]?.sequence?.length;
  return (
    group.type === input.type &&
    Number.isSafeInteger(width) &&
    width > 0 &&
    expected.size === rows.length &&
    rows.every((row) => {
      const original = expected.get(row?.name);
      return (
        typeof original?.sequence === 'string' &&
        typeof row?.sequence === 'string' &&
        row.sequence.length === width &&
        row.sequence.replaceAll('-', '').toUpperCase() === original.sequence.toUpperCase() &&
        (original.type !== 'database' || ['gene_id', 'transcript_id', 'sequence_type', 'region'].every(
          (key) => row[key] == null || original[key] == null || String(row[key]) === String(original[key]),
        )) &&
        expected.delete(row.name)
      );
    })
  );
}

export function inspectAlignmentMarkers(result) {
  const group = result?.[0];
  if (group?.type !== 'nucleotide') return null;
  if (typeof group.result !== 'string' || !group.result.length)
    return { status: 'unavailable', reason: 'alignment_marker_line_missing' };
  const rows = group.data?.map((record) => record.sequence);
  if (!rows?.length || rows.some((row) => row?.length !== group.result.length))
    return { status: 'unavailable', reason: 'alignment_marker_width_mismatch' };
  const falseMatches = [];
  let falseMatchCount = 0;
  for (let index = 0; index < group.result.length; index++) {
    const base = rows[0][index].toUpperCase();
    if (
      group.result[index] === '*' &&
      (base === '-' || rows.some((row) => row[index].toUpperCase() !== base))
    ) {
      falseMatchCount++;
      if (falseMatches.length < 100) falseMatches.push(index + 1);
    }
  }
  return {
    false_match_count: falseMatchCount,
    first_false_match_columns: falseMatches,
    list_truncated: falseMatchCount > falseMatches.length,
  };
}
