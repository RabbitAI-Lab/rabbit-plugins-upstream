import { createHash } from 'node:crypto';
import path from 'node:path';
import { readExisting, saveJson } from './genes.mjs';
import { diagnosticMessage, errorDetail, isRequestValidationRejection, SITES } from './api.mjs';
import { checkAdditionalToolInputs, createTaskInputPreflight } from './task-preflight.mjs';
import {
  alignmentArgumentsMatch,
  completeAlignmentResult,
  inspectAlignmentMarkers,
  prepareAlignment,
  resolveAlignmentInputs,
} from './alignment.mjs';
import {
  aavArgumentsMatch,
  aavWtReference,
  completeAavResult,
  prepareAav,
} from './aav.mjs';

export const TOOLS = [
  'rna-splicer',
  'pathogenicity',
  'aso',
  'sequence-alignment',
  'aav-viability',
];
const TERMINAL = new Set([
  'complete', 'failed', 'partial', 'needs_input', 'preflight_failed', 'submission_rejected', 'submission_unknown',
]);
const EARLY_PATHOGENICITY_ERROR =
  'We apologize, but it seems there was an issue with the task you submitted.';
const requireString = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing ${label}`);
};
const PUBLIC_ORIGINS = new Set(Object.values(SITES));
function validSourceUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      PUBLIC_ORIGINS.has(url.origin) &&
      !url.username &&
      !url.password &&
      value.startsWith(url.origin + '/')
    );
  } catch {
    return false;
  }
}

export function prepareTasks(document, tool, { forResume = false } = {}) {
  if (!TOOLS.includes(tool)) throw new Error('Unknown calculation tool');
  if (tool === 'sequence-alignment') return prepareAlignment(document);
  if (tool === 'aav-viability') return prepareAav(document, { forResume });
  if (!document || !Array.isArray(document.inputs) || !document.inputs.length)
    throw new Error('Expected nonempty inputs array');
  if (tool === 'pathogenicity' && document.sync !== undefined && typeof document.sync !== 'boolean')
    throw new Error('Specify sync as a JSON boolean');
  const validation = document.validation;
  const needsGeneRelative =
    tool !== 'aso' || document.inputs.some((input) => input?.exon?.mode === 'coordinate');
  if (
    (needsGeneRelative && validation?.coordinate_system !== 'icyagen_gene_relative') ||
    (validation?.coordinate_system !== undefined &&
      validation?.coordinate_system !== 'icyagen_gene_relative') ||
    validation?.confirmed !== true ||
    !validSourceUrl(validation?.source_url) ||
    !Number.isFinite(Date.parse(validation?.checked_at))
  )
    throw new Error(
      'Resolve inputs on iCyagen first; include validation coordinate_system, source_url, checked_at and confirmed',
    );
  const inputs = document.inputs.map((input, index) => {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new Error('Invalid tool input');
    requireString(input.gene_id, 'gene_id');
    if (!/^\d+$/.test(input.gene_id) || /^0+$/.test(input.gene_id))
      throw new Error('Specify a positive numeric gene_id');
    requireString(input.transcript_id, 'transcript_id');
    requireString(input.gene_name, 'gene_name');
    let payload;
    if (tool === 'aso') {
      if (!['skip_exon', 'include_exon', 'degradation_mrna'].includes(input.mode))
        throw new Error('Invalid ASO mode');
      payload = {
        mode: input.mode,
        gene_id: input.gene_id,
        gene_name: input.gene_name,
        transcript_id: input.transcript_id,
      };
      if (input.mode === 'degradation_mrna') {
        for (const field of ['sugar_mods', 'backbone_mods', 'transfection_method']) {
          requireString(input[field], field);
          payload[field] = input[field];
        }
        if (
          !['Electroporation', 'Gymnosis', 'Lipofection', 'Other'].includes(
            input.transfection_method,
          )
        )
          throw new Error('Invalid transfection method');
        if (!Number.isInteger(input.dosage) || input.dosage <= 0 || input.dosage > 100000)
          throw new Error('Specify a dosage from 1 to 100000 nM as an integer');
        payload.dosage = input.dosage;
      } else {
        if (!Number.isInteger(input.aso_length) || input.aso_length < 15 || input.aso_length > 30)
          throw new Error('ASO length must be 15..30');
        if (input.mutation != null && typeof input.mutation !== 'string')
          throw new Error('Optional ASO mutation must be text');
        payload.aso_length = input.aso_length;
        payload.mutation = input.mutation ?? '';
        if (
          input.exon?.mode === 'number' &&
          Number.isSafeInteger(input.exon.number) &&
          input.exon.number > 0
        )
          payload.exon = { mode: 'number', number: input.exon.number };
        else if (
          input.exon?.mode === 'coordinate' &&
          Number.isSafeInteger(input.exon.coordinates?.start) &&
          Number.isSafeInteger(input.exon.coordinates?.end) &&
          input.exon.coordinates.start >= 1 &&
          input.exon.coordinates.end >= input.exon.coordinates.start &&
          input.exon.coordinates.end - input.exon.coordinates.start <= 500
        )
          payload.exon = { mode: 'coordinate', coordinates: { ...input.exon.coordinates } };
        else throw new Error('Specify a positive target exon number or positive ordered coordinates with end - start at most 500');
      }
    } else {
      if (typeof input.ref !== 'string' || !/^[ACGTN]+$/i.test(input.ref) || input.ref.length > 50)
        throw new Error('Specify ref as 1 to 50 bases using A, C, G, T or N');
      if (typeof input.alt !== 'string' || !/^[ACGTN]*$/i.test(input.alt) || input.alt.length > 100)
        throw new Error('Specify alt as up to 100 bases using A, C, G, T or N');
      const ref = input.ref.toUpperCase();
      const alt = input.alt.toUpperCase();
      if (ref === alt) throw new Error('Alternate sequence must differ from the reference sequence');
      if (!input.alt && input.deletion_confirmed !== true)
        throw new Error('Confirm deletion explicitly for empty alt');
      if (
        typeof input.gene_pos !== 'string' ||
        !/^\d+$/.test(input.gene_pos) ||
        Number(input.gene_pos) < 1 ||
        !Number.isSafeInteger(Number(input.gene_pos) + (ref.length - 1))
      )
        throw new Error('Expected resolved positive gene-relative position as string');
      payload = {
        gene_id: input.gene_id,
        gene_name: input.gene_name,
        transcript_id: input.transcript_id,
        gene_pos: input.gene_pos,
        ref,
        alt,
      };
    }
    if (!forResume) checkAdditionalToolInputs(tool, payload);
    const inputIndex = input.input_index ?? index + 1;
    if (!Number.isSafeInteger(inputIndex) || inputIndex < 1)
      throw new Error('Invalid original input_index');
    return { input_index: inputIndex, label: String(input.label ?? inputIndex), payload };
  });
  if (new Set(inputs.map((input) => input.input_index)).size !== inputs.length)
    throw new Error('Duplicate input_index');
  const size = tool === 'aso' ? 1 : 5;
  const tasks = [];
  for (let start = 0; start < inputs.length; start += size) {
    const batch = inputs.slice(start, start + size);
    tasks.push({
      batch: tasks.length + 1,
      members: batch.map(({ input_index, label }) => ({ input_index, label })),
      payload:
        tool === 'aso'
          ? batch[0].payload
          : {
              inputs: batch.map((input) => input.payload),
              ...(tool === 'pathogenicity' ? { sync: document.sync === true } : {}),
            },
      status: 'pending',
    });
  }
  return { tool, validation, tasks };
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const statusName = value => String(value ?? '').trim().toUpperCase();
const hasText = value => typeof value === 'string' && value.trim().length > 0;
const isVariantTask = tool => tool === 'rna-splicer' || tool === 'pathogenicity';

function variantIdentity(row, resultTool) {
  const path = resultTool === 'pathogenicity';
  const gene = path ? row?.ncbi_gene_id ?? row?.id ?? row?.gene_id : row?.gene_id;
  const position = path ? row?.input_pos ?? row?.relative_site ?? row?.gene_pos : row?.gene_pos;
  // RNA detail reports the position in its padded window and echoes the padding in mv_len.
  const offset = resultTool === 'rna-splicer' ? row?.mv_len ?? 0 : 0;
  const unpadded = Number(position) - offset;
  if (!/^\d+$/.test(String(gene ?? '')) || !/^\d+$/.test(String(position ?? '')) ||
      !Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(unpadded) || unpadded < 1 ||
      !hasText(row?.transcript_id) || !hasText(row?.ref) || typeof row.alt !== 'string') return null;
  return JSON.stringify([
    String(gene), row.transcript_id, unpadded, row.ref.toUpperCase(), row.alt.toUpperCase(),
  ]);
}

function rnaPredictionPresent(prediction) {
  // End exons can legitimately omit one or both SpliceAI score pairs.
  return prediction?.match === true && Array.isArray(prediction.cut_infos) &&
    prediction.cut_infos.every(record) &&
    [prediction.spliceai_acceptor, prediction.spliceai_donor].every(pair =>
      pair === undefined || (record(pair) && Number.isFinite(pair.sa_pred_mt) && Number.isFinite(pair.sa_pred_wt)));
}

function variantResultCheck(data, expectedCount, tool, payload) {
  const expected = payload?.inputs ?? data.arguments?.inputs;
  const result = data.result;
  if (!Array.isArray(expected) || !expected.length) return { error: 'result_inputs_unverified' };
  const expectedKeys = expected.map(input => variantIdentity(input));
  if (expectedKeys.includes(null)) return { error: 'result_inputs_unverified' };
  const unmatched = new Map();
  for (const [index, key] of expectedKeys.entries()) {
    if (!unmatched.has(key)) unmatched.set(key, []);
    unmatched.get(key).push(index + 1);
  }

  const path = tool === 'pathogenicity';
  const rows = Array.isArray(result) ? result : [];
  const invalidRows = [];
  for (const [index, row] of rows.entries()) {
    const prediction = path ? row : row?.result;
    const key = variantIdentity(prediction, tool);
    const rowStatus = statusName(row?.status ?? row?.state);
    const hasPrediction = path
      ? [prediction?.prediction, prediction?.result_key, prediction?.result].some(hasText)
      : rnaPredictionPresent(prediction);
    let reason;
    if (rowStatus !== 'SUCCESS') reason = 'row_not_successful';
    else if (!key || !unmatched.get(key)?.length) reason = 'row_identity_mismatch';
    else if (!hasPrediction) reason = 'row_prediction_missing';
    else unmatched.get(key).shift();
    if (reason) invalidRows.push({ row: index + 1, reason });
  }
  const missingInputs = [...unmatched.values()].flat().sort((left, right) => left - right);
  const declaredCount = data.schedule?.count;
  if (!Array.isArray(result) || missingInputs.length || invalidRows.length ||
      (expectedCount !== undefined && expectedKeys.length !== expectedCount) ||
      (Number.isSafeInteger(declaredCount) && declaredCount > 0 && declaredCount !== expectedKeys.length))
    return {
      error: 'variant_result_incomplete',
      expected_rows: expectedCount ?? expectedKeys.length,
      received_rows: rows.length,
      missing_input_rows: missingInputs,
      invalid_rows: invalidRows,
      ...(Number.isSafeInteger(declaredCount) ? { declared_rows: declaredCount } : {}),
    };
  return null;
}

function asoResultCheck(data) {
  const mode = data.arguments?.mode;
  if (!['skip_exon', 'include_exon', 'degradation_mrna'].includes(mode))
    return { error: 'aso_mode_unverified' };
  const rows = data.result?.data;
  if (!Array.isArray(rows)) return { error: 'aso_candidate_array_missing' };
  const total = data.result.meta?.total;
  if ((mode === 'degradation_mrna' || data.result.meta !== undefined) &&
      (!Number.isSafeInteger(total) || total < 0 || total !== rows.length))
    return { error: 'aso_candidate_total_mismatch', declared_rows: Number.isSafeInteger(total) ? total : null,
      received_rows: rows.length };
  const invalidRow = rows.findIndex(row => !hasText(row?.sequence));
  if (invalidRow !== -1) return { error: 'aso_candidate_unverified', row: invalidRow + 1 };
  return null;
}

export function assessTaskResult(data, expectedCount, tool, payload) {
  if (!record(data)) return { status: 'unknown' };
  const status = statusName(data.status);
  if (['ERROR', 'FAILED', 'FAILURE', 'REVOKED', 'CANCELLED'].includes(status))
    return { status: 'failed', error: 'task_failed', error_message: diagnosticMessage(data.message ?? data.error) ??
      'iCyagen reported a task failure without a reason. Check the task ID, tool and site before retrying.' };
  if (['STARTED', 'RUNNING', 'PENDING', 'QUEUED'].includes(status)) return { status: 'running' };
  const count = data.schedule?.count;
  const done = status === 'SUCCESS' || (!status && tool !== 'aso' &&
    Number.isSafeInteger(count) && count > 0 && data.schedule.value === count);
  if (!done) return { status: Number.isSafeInteger(count) && count > 0 ? 'running' : 'unknown' };

  if (payload && !argumentsMatch(tool, payload, data.arguments))
    return { status: 'partial', error: 'result_parameters_mismatch_or_missing' };

  let issue;
  if (isVariantTask(tool)) issue = variantResultCheck(data, expectedCount, tool, payload);
  else if (tool === 'aso') issue = asoResultCheck(data);
  else if (tool === 'sequence-alignment' && !completeAlignmentResult(data.result, data.arguments?.inputs?.[0]))
    issue = { error: 'alignment_result_unverified' };
  else if (tool === 'aav-viability' && !completeAavResult(data.result, data.arguments?.inputs?.[0]))
    issue = { error: 'aav_result_unverified' };
  if (issue) {
    const { error, ...details } = issue;
    return { status: 'partial', error, ...(Object.keys(details).length ? { result_validation: details } : {}) };
  }
  return { status: 'complete' };
}

export function taskStatus(data, expectedCount, tool) {
  return assessTaskResult(data, expectedCount, tool).status;
}

export function argumentsMatch(tool, payload, actual) {
  if (!actual || typeof actual !== 'object') return false;
  if (tool === 'sequence-alignment') return alignmentArgumentsMatch(payload, actual);
  if (tool === 'aav-viability') return aavArgumentsMatch(payload, actual);
  if (tool !== 'aso') {
    if (!Array.isArray(actual.inputs) || actual.inputs.length !== payload.inputs.length)
      return false;
    const fields = ['gene_id', 'transcript_id', 'gene_pos', 'ref', 'alt'];
    if (!actual.inputs.every((input) =>
      input && typeof input === 'object' && !Array.isArray(input) &&
      fields.every((field) => input[field] == null || ['string', 'number'].includes(typeof input[field]))))
      return false;
    const key = (input) =>
      fields.map((field) => String(input[field] ?? '')).join('|');
    return (
      JSON.stringify(payload.inputs.map(key).sort()) ===
      JSON.stringify(actual.inputs.map(key).sort())
    );
  }
  const fields =
    payload.mode === 'degradation_mrna'
      ? [
          'mode',
          'gene_id',
          'transcript_id',
          'sugar_mods',
          'backbone_mods',
          'transfection_method',
          'dosage',
        ]
      : ['mode', 'gene_id', 'transcript_id', 'aso_length'];
  if (!fields.every((field) => String(payload[field]) === String(actual[field]))) return false;
  if (payload.mode === 'degradation_mrna') return true;
  if (
    String(payload.mutation || '') !== String(actual.mutation || '') ||
    payload.exon.mode !== actual.exon?.mode
  )
    return false;
  return payload.exon.mode === 'number'
    ? String(payload.exon.number) === String(actual.exon.number)
    : ['start', 'end'].every(
        (key) => String(payload.exon.coordinates[key]) === String(actual.exon.coordinates?.[key]),
      );
}

export async function runTasks({
  client,
  document,
  tool,
  directory,
  resume = false,
  waitMs = 60000,
  now = () => Date.now(),
  delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  const filename = path.join(directory, 'tasks.json');
  let state = await readExisting(filename);
  if (resume && !state) throw new Error('No tasks.json to resume; use the original output directory');
  if (state && !resume) throw new Error('Output already exists; use --resume or a new directory');
  if (state &&
    (state.operation !== 'tools' || state.tool !== tool || state.origin !== client.origin))
    throw new Error('Resume inputs, tool or site changed');
  const alignment = tool === 'sequence-alignment'
    ? await resolveAlignmentInputs(client, document,
      state ? state.tasks?.[0]?.payload?.inputs?.[0]?.data ?? [] : undefined)
    : null;
  const plan = prepareTasks(alignment?.document ?? document, tool, { forResume: Boolean(state) });
  if (plan.validation && new URL(plan.validation.source_url).origin !== client.origin)
    throw new Error('Resolve and submit on the same iCyagen site');
  const sign = (value) => createHash('sha256')
    .update(JSON.stringify({ origin: client.origin, plan: value }))
    .digest('hex');
  // Raw sequence inputs are retained for provenance. The submitted payload defines task identity.
  const normalizedPlan = ['sequence-alignment', 'aav-viability'].includes(tool)
    ? { ...plan, tasks: plan.tasks.map(({ raw_inputs, ...task }) => task) }
    : plan;
  const signature = sign(normalizedPlan);
  if (state && state.signature !== signature && state.signature !== sign(plan))
    throw new Error('Resume inputs, tool or site changed');
  state ||= {
    schema_version: 1,
    operation: 'tools',
    origin: client.origin,
    signature,
    ...plan,
    created_at: new Date().toISOString(),
  };
  if (alignment?.lookups.length) {
    for (const { input_index } of alignment.lookups) {
      const index = input_index - 1;
      const raw = state.tasks[0].raw_inputs[index];
      const input = document.inputs[index];
      if (typeof input.name === 'string') raw.name = input.name;
      else delete raw.name;
      if (typeof input.sequence === 'string') raw.sequence = input.sequence;
      else delete raw.sequence;
    }
    state.tasks[0].sequence_lookups = alignment.lookups;
  }
  state.signature = signature;
  const save = async () => {
    state.updated_at = new Date().toISOString();
    await saveJson(filename, state);
  };
  await save();
  let deadline = now() + waitMs;
  const verifyInputs = isVariantTask(tool) || tool === 'aso' ? createTaskInputPreflight(client) : null;
  for (const task of state.tasks) {
    // An interrupted POST may have been accepted. Never replay it on resume.
    if (task.status === 'submitting') {
      task.status = 'submission_unknown';
      await save();
    }
    if (task.id && task.status === 'pending') task.status = 'running';
    if (resume && task.id && task.status === 'complete') {
      const priorCheck = assessTaskResult(task.response?.data, task.members.length, tool, task.payload);
      const recheck = isVariantTask(tool) || tool === 'aso';
      if (priorCheck.status === 'running' || (recheck &&
        (priorCheck.status !== 'complete' || task.error === 'poll_failed'))) {
        task.status = 'running';
        delete task.marker_check;
        delete task.wt_reference;
        await save();
      } else if (tool === 'sequence-alignment' && priorCheck.status === 'complete') {
        task.marker_check = inspectAlignmentMarkers(task.response.data.result);
        await save();
      }
    }
    // Recheck a known failed or incomplete partial task on an explicit resume; never submit it again.
    if (
      resume &&
      task.id &&
      (task.status === 'failed' ||
        (task.status === 'partial' &&
          ![
            'result_parameters_mismatch_or_missing',
            'alignment_result_unverified',
            'aav_result_unverified',
          ].includes(task.error)))
    ) {
      if (task.status === 'failed') task.previous_failure ??= task.response;
      task.status = 'running';
      await save();
    }
    if (resume && tool === 'sequence-alignment' && task.status === 'complete') {
      const data = task.response?.data;
      if (taskStatus(data, task.members.length, tool) !== 'complete' ||
          !alignmentArgumentsMatch(task.payload, data.arguments)) {
        task.status = 'partial';
        task.error = 'alignment_result_unverified';
        delete task.marker_check;
        await save();
      }
    }
    if (resume && tool === 'aav-viability' && task.status === 'complete') {
      const data = task.response?.data;
      if (taskStatus(data, task.members.length, tool) !== 'complete' ||
          !aavArgumentsMatch(task.payload, data.arguments)) {
        task.status = 'partial';
        task.error = 'aav_result_unverified';
        delete task.wt_reference;
        await save();
      }
    }
    if (resume && task.status === 'preflight_failed' && !task.id && !task.submission_started_at)
      task.status = 'pending';
    if (TERMINAL.has(task.status)) continue;
    if (now() >= deadline) break;
    // A new synchronous RNA task has returned this error before its result was ready.
    let earlyErrorReads =
      tool === 'pathogenicity' && task.payload.sync === true && task.status === 'pending' ? 2 : 0;
    if (task.status === 'pending') {
      if (verifyInputs) {
        const preflightStartedAt = now();
        task.preflight = await verifyInputs(tool, task);
        deadline += now() - preflightStartedAt;
        if (task.preflight.status !== 'verified') {
          task.status = task.preflight.status;
          await save();
          continue;
        }
        await save();
        if (now() >= deadline) break;
      }
      task.status = 'submitting';
      task.submission_started_at = new Date().toISOString();
      await save();
      try {
        const payload = tool === 'aso' && task.payload.aso_length !== undefined
          ? { ...task.payload, aso_length: String(task.payload.aso_length) }
          : task.payload;
        const response = await client.request('POST', '/api/v1/' + tool + '/submit', payload);
        if (typeof response.data?.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(response.data.id))
          throw new Error('No valid task id');
        task.id = response.data.id;
        task.submission = response;
        task.status = 'running';
        task.result_url = `${client.origin}/tools/${tool}${['aso', 'aav-viability'].includes(tool) ? '' : `/${task.id}`}`;
        await save();
      } catch (error) {
        task.status = isRequestValidationRejection(error) ? 'submission_rejected' : 'submission_unknown';
        task.error = error.kind || 'submission_response_unusable';
        task.error_detail = errorDetail(error, 'task_submit');
        await save();
        continue;
      }
    }
    let first = true;
    while (now() < deadline) {
      if (!first) {
        const interval = tool === 'aso' ? 15000 : 5000;
        if (now() + interval >= deadline) break;
        await delay(interval);
      }
      first = false;
      try {
        task.response = await client.request('GET', '/api/v1/' + tool + '/' + task.id);
        const data = task.response.data;
        const assessment = assessTaskResult(data, task.members.length, tool, task.payload);
        const recheckEarlyError =
          earlyErrorReads > 0 &&
          data?.status === 'ERROR' &&
          data.message === EARLY_PATHOGENICITY_ERROR &&
          data.schedule?.value === 0 &&
          data.result === null;
        if (recheckEarlyError) task.previous_failure ??= task.response;
        delete task.error;
        delete task.error_detail;
        delete task.error_message;
        delete task.result_validation;
        delete task.marker_check;
        delete task.wt_reference;
        Object.assign(task, assessment);
        if (task.error === 'result_parameters_mismatch_or_missing')
          task.error_detail = errorDetail(null, 'task_result_validation');
        if (tool === 'sequence-alignment' && task.status === 'complete')
          task.marker_check = inspectAlignmentMarkers(data.result);
        else if (tool === 'aav-viability' && task.status === 'complete')
          task.wt_reference = aavWtReference(task.payload.inputs[0].serotype);
        await save();
        if (recheckEarlyError) {
          earlyErrorReads--;
          continue;
        }
        earlyErrorReads = 0;
        if (TERMINAL.has(task.status) || task.status === 'unknown') break;
      } catch (error) {
        task.error = error.kind || 'poll_failed';
        task.error_detail = errorDetail(error, 'task_poll');
        await save();
        break;
      }
    }
  }
  state.status = state.tasks.every((task) => task.status === 'complete') ? 'complete' : 'partial';
  await save();
  return state;
}

export async function enablePathogenicitySplicing({ client, taskId, directory, resume = false }) {
  if (!/^[a-zA-Z0-9_-]+$/.test(taskId ?? ''))
    throw new Error('Specify a valid --task-id');
  const filename = path.join(directory, `pathogenicity-splicing-${taskId}.json`);
  let state = await readExisting(filename);
  if (resume && (!state || state.operation !== 'enable-splicing' ||
    state.origin !== client.origin || state.id !== taskId))
    throw new Error('Use --resume with the original task, site and output directory');
  if (state && !resume)
    throw new Error('Result file already exists; use --resume to check the original task');
  const save = () => saveJson(filename, state);
  if (!state) {
    state = {
      schema_version: 1,
      operation: 'enable-splicing',
      origin: client.origin,
      id: taskId,
      show_rna_splicer: null,
      status: 'submission_unknown',
    };
    await save();
    try {
      state.enable_response = await client.request('PUT', '/api/v1/pathogenicity/rna-splicer', {
        id: taskId,
      });
      state.status = 'partial';
    } catch (error) {
      state.enable_error = errorDetail(error, 'splicing_enable');
    }
    await save();
  }
  const unverifiedStatus = state.enable_response ? 'partial' : 'submission_unknown';
  try {
    state.response = await client.request('GET', '/api/v1/pathogenicity/' + taskId);
    const data = state.response.data;
    state.show_rna_splicer = typeof data?.show_rna_splicer === 'boolean' ? data.show_rna_splicer : null;
    delete state.error_detail;
    delete state.prediction_status;
    delete state.splicing_results_available;
    if (state.show_rna_splicer === true) {
      state.status = 'complete';
      state.prediction_status = taskStatus(data, undefined, 'pathogenicity');
      state.splicing_results_available = Array.isArray(data.result) &&
        data.result.some(row => record(row?.splicer_info) && Object.keys(row.splicer_info).length > 0);
      delete state.error;
    } else {
      state.status = unverifiedStatus;
      state.error = 'splicing_not_enabled';
    }
  } catch (error) {
    state.status = unverifiedStatus;
    delete state.prediction_status;
    delete state.splicing_results_available;
    state.error = 'splicing_verification_failed';
    state.error_detail = errorDetail(error, 'splicing_result');
  }
  await save();
  return { status: state.status, filename, show_rna_splicer: state.show_rna_splicer,
    ...(state.status === 'complete' ? {
      prediction_status: state.prediction_status, splicing_results_available: state.splicing_results_available,
    } : {}),
  };
}
