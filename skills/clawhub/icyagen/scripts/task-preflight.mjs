import {
  ApiError, asoCoordinateBounds, diagnosticMessage, errorDetail, readTranscriptStructure, relatedHasTranscript,
} from './api.mjs';

class TaskInputError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

const ASO_BACKBONES = new Map([
  ['5xMOE,10xDNA,5xMOE', ['19xPS', '5xPS,9xPO,5xPS']],
  ['3xcEt,10xDNA,3xcEt', ['15xPS', '3xPS,9xPO,3xPS']],
  ['2xLNA,12xDNA,2xLNA', ['15xPS', '2xPS,11xPO,2xPS']],
]);

export function checkAdditionalToolInputs(tool, input) {
  if (tool === 'aso') {
    if (input.mode === 'degradation_mrna' &&
        !ASO_BACKBONES.get(input.sugar_mods)?.includes(input.backbone_mods))
      throw new TaskInputError('aso_modification_pair_invalid', 'Use a sugar_mods and backbone_mods pair offered together by the ASO form.');
    if (input.mutation?.length > 200)
      throw new TaskInputError('aso_mutation_too_long', 'Optional ASO mutation must be at most 200 characters.');
  } else if (typeof input.alt === 'string' && /N/i.test(input.alt)) {
    throw new TaskInputError('variant_alt_unsupported_base', 'Use A, C, G or T for alternate bases. Verify any ambiguous base before submitting.');
  }
}

const TOOL_TRANSCRIPT_REJECTIONS = new Set([
  '请检查输入的基因的转录本和蛋白质信息',
  '该基因chromosome_id不符合工具页要求',
  'Please check the transcripts and protein information for the gene you input',
  'The gene chromosome_id does not meet the requirements of the tool page',
]);

const ASO_MUTATION_REJECTIONS = new Set([
  '突变详细信息解读结果为空', '突变跨多个exon',
  '当前转录本和突变位置计算出来的碱基和突变表达式中的碱基不一致',
  '请提供正确的基因和突变信息，e.g. TP53:c.123T>G',
  'Please provide the correct gene and mutation information, e.g. TP53:c.123T>G',
  'no result', 'cds pattern: cross more than one exon',
]);

function endpoints(rows) {
  return Array.isArray(rows) && rows.length === 2 &&
    rows.every(value => Number.isSafeInteger(value) && value > 0) && rows[0] <= rows[1];
}

function rememberSource(sources, source) {
  if (!source?.url) return;
  sources.push({
    method: source.method,
    url: source.url,
    ...(source.retrieved_at ? { retrieved_at: source.retrieved_at } : {}),
  });
}

function verifyReference(input, { data, source }) {
  const sequence = data.sequence;
  if (typeof sequence !== 'string' || !sequence.length)
    throw new ApiError('reference_sequence_unavailable', null, source);
  const start = Number(input.gene_pos);
  const end = start + (input.ref.length - 1);
  if (end > sequence.length)
    throw new TaskInputError('variant_range_out_of_bounds', `Reference interval exceeds the gene sequence length of ${sequence.length}.`);
  if (sequence.slice(start - 1, end).toUpperCase() !== input.ref)
    throw new TaskInputError('variant_reference_mismatch', 'Reference bases differ from the sequence at this gene-relative position.');
}

function verifyAsoTarget(input, transcript, source) {
  const rawExons = transcript.exons;
  if (!Array.isArray(rawExons) || !rawExons.length || !rawExons.every(endpoints))
    throw new ApiError('transcript_exons_unverified', null, source);
  if (input.exon.mode === 'number') {
    if (input.exon.number > rawExons.length)
      throw new TaskInputError('aso_exon_out_of_range', `Choose an exon from 1 to ${rawExons.length} for this transcript.`);
    return;
  }
  const bounds = asoCoordinateBounds([...rawExons].sort((left, right) => left[0] - right[0]));
  if (!bounds)
    throw new TaskInputError('aso_coordinate_mode_unavailable', 'This transcript does not have an ASO coordinate window. Verify an exon number.');
  const { start, end } = input.exon.coordinates;
  if (start < bounds.min || end > bounds.max)
    throw new TaskInputError('aso_coordinates_out_of_range', `Choose coordinates within ${bounds.min}–${bounds.max} for this transcript.`);
}

async function verifyAsoMutation(client, input, mutation, sequenceLength, sources) {
  const response = await client.request('POST', '/api/v1/mutation/analyze', {
    mutation, mode: 'gene', gene_id: input.gene_id, transcript_id: input.transcript_id,
  });
  rememberSource(sources, response.source);
  const { site, related, type, msg } = response.data ?? {};
  if (msg)
    throw new TaskInputError('aso_mutation_warning', diagnosticMessage(msg) ?? 'The site reported a warning for the ASO mutation.');
  if (type === 'type_g' || !endpoints(site) || site[1] > sequenceLength)
    throw new TaskInputError('aso_mutation_site_unverified', 'The mutation did not resolve to a single gene-relative interval.');
  if (String(related?.id) !== input.gene_id)
    throw new TaskInputError('aso_mutation_gene_mismatch', 'The mutation resolved to a different gene.');
  if (!relatedHasTranscript(related, input.transcript_id))
    throw new TaskInputError('aso_mutation_transcript_unverified', 'The mutation could not be verified against the selected transcript.');
}

function isInputRejection(error, stage) {
  if (error instanceof TaskInputError) return true;
  if (!(error instanceof ApiError) || error.kind !== 'application_error') return false;
  const { message, application_code: code } = error.diagnostics;
  const text = (message ?? '').replace(/[.。]$/, '');
  if (stage === 'transcript_lookup') {
    if (code === 4041) return /^(?:Gene not found|Invalid gene_id|基因不存在|无效的基因ID)$/i.test(text);
    return code === 500 && TOOL_TRANSCRIPT_REJECTIONS.has(text);
  }
  return stage === 'aso_mutation_lookup' && code === 500 && (
    ASO_MUTATION_REJECTIONS.has(text) || /^cds pattern: nt_from_po\([ACGTN]+\) != [ACGTN]+$/i.test(text)
  );
}

export function createTaskInputPreflight(client) {
  const genes = new Map();
  async function verifyRow(tool, input, member) {
    const row = { input_index: member.input_index, sources: [] };
    let stage = 'transcript_lookup';
    try {
      if (!genes.has(input.gene_id))
        genes.set(input.gene_id, readTranscriptStructure(client, input.gene_id));
      const metadata = await genes.get(input.gene_id);
      rememberSource(row.sources, metadata.source);
      if (tool === 'pathogenicity' || tool === 'aso') {
        const species = String(metadata.data.species ?? '');
        if (!/^\d+$/.test(species))
          throw new ApiError('gene_species_unverified', null, metadata.source);
        if (species !== '9606')
          throw new TaskInputError('tool_species_unsupported', 'The iCyagen form for this tool supports human genes only (9606).');
      }
      const transcript = metadata.data.transcripts.flatMap(group => group.data)
        .find(candidate => candidate.id === input.transcript_id);
      if (!transcript)
        throw new TaskInputError('transcript_unavailable', 'The selected transcript ID and version were not found for this gene.');

      stage = 'input_validation';
      checkAdditionalToolInputs(tool, input);
      if (tool !== 'aso') verifyReference(input, metadata);
      else if (input.exon) {
        verifyAsoTarget(input, transcript, metadata.source);
        const mutation = (input.mutation ?? '').trim();
        if (mutation) {
          stage = 'aso_mutation_lookup';
          const sequence = metadata.data.sequence;
          if (typeof sequence !== 'string' || !sequence.length)
            throw new ApiError('reference_sequence_unavailable', null, metadata.source);
          await verifyAsoMutation(client, input, mutation, sequence.length, row.sources);
        }
      }
      return { ...row, status: 'verified' };
    } catch (error) {
      const invalid = isInputRejection(error, stage);
      const detail = error instanceof ApiError ? errorDetail(error, stage) : null;
      return {
        ...row,
        status: invalid ? 'needs_input' : 'preflight_failed',
        error: error.kind ?? 'preflight_failed',
        message: error instanceof TaskInputError ? error.message :
          detail?.message ?? 'The iCyagen input check could not be completed.',
        ...(detail ? { error_detail: detail } : {}),
      };
    }
  }
  return async (tool, task) => {
    const inputs = tool === 'aso' ? [task.payload] : task.payload.inputs;
    const rows = [];
    for (const [index, input] of inputs.entries())
      rows.push(await verifyRow(tool, input, task.members[index]));
    const status = rows.some(row => row.status === 'preflight_failed') ? 'preflight_failed'
      : rows.some(row => row.status === 'needs_input') ? 'needs_input' : 'verified';
    return { status, rows };
  };
}
