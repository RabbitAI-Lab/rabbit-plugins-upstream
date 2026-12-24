import path from 'node:path';
import { collectPages, errorDetail, readTranscripts, relatedHasTranscript, resolveGene } from './api.mjs';
import { parseGeneInput } from './local-data.mjs';
import { readExisting, saveJson } from './genes.mjs';

const POSITION = String.raw`[-*]?[1-9]\d*(?:[+-][1-9]\d*)?`;
const HGVS = new RegExp(
  String.raw`^([A-Za-z0-9_.-]+):c\.(${POSITION})(?:_(${POSITION}))?` +
    String.raw`(?:([ACGT]+)>([ACGT]+)|(delins)([ACGT]+)|(del)([ACGT]*)|(dup)([ACGT]*)|(ins)([ACGT]+)|(inv))$`,
  'i',
);
const COMPLEMENT = { A: 'T', T: 'A', C: 'G', G: 'C' };
const MAX_SPAN = 50; // Website form limit for one edited range.
const MAX_ALT = 100;
const TRANSCRIPT_PREFIX = /^(?:[NX][MR]_\d+|ENS[A-Z]*T\d+)(?:\.\d+)?$/i;

/** Local syntax check only; positions are resolved by the platform, never computed here. */
export function parseCodingVariant(text) {
  const m = HGVS.exec(String(text ?? '').trim());
  if (!m) return null;
  const [, gene, start, end] = m;
  const up = (value) => (value ?? '').toUpperCase();
  if (m[4]) return { gene, start, end, type: 'substitution', ref: up(m[4]), alt: up(m[5]) };
  if (m[6]) return { gene, start, end, type: 'delins', alt: up(m[7]) };
  if (m[8]) return { gene, start, end, type: 'deletion', ref: up(m[9]) };
  if (m[10]) return { gene, start, end, type: 'duplication', ref: up(m[11]) };
  if (m[12]) return end ? { gene, start, end, type: 'insertion', inserted: up(m[13]) } : null;
  if (m[14]) return end ? { gene, start, end, type: 'inversion' } : null;
  return null;
}

function unsupportedVariantMessage(value) {
  const text = String(value ?? '').trim();
  if (/^(?:[\w.-]+:)?p\./i.test(text))
    return 'Protein notation identifies an amino-acid change. Supply the verified nucleotide change for the target transcript.';
  if (/^(?:[\w.-]+:)?g\.|^(?:chr)?(?:\d+|X|Y|M|MT):\d/i.test(text))
    return 'Verify the genome assembly and target transcript, then supply a coding change or verified iCyagen gene-relative inputs.';
  if (/^(?:##fileformat=VCF|#CHROM\t|[^\t\r\n]+\t\d+\t[^\t]+\t[ACGTN]+\t)/i.test(text))
    return 'This command does not import VCF. Select the exact record and reference assembly, then supply a verified coding change.';
  return 'resolve accepts GENE:c. substitution, del, dup, ins, delins or inv; provide a verified coding annotation';
}

function insertionBoundary(variant) {
  const readPosition = (text) => {
    const [, region, base, offset] = /^([-*]?)(\d+)([+-]\d+)?$/.exec(text);
    return { region, base: Number(base), offset: Number(offset ?? 0) };
  };
  const [left, right] = [variant.start, variant.end].map(readPosition);
  if ([left.base, right.base, left.offset, right.offset].every(Number.isSafeInteger)) {
    if (left.region === right.region && left.base === right.base) {
      if (right.offset === left.offset + 1) return { kind: 'same_anchor', left };
    } else {
      const consecutiveAnchors =
        (left.region === right.region && right.base === left.base + (left.region === '-' ? -1 : 1)) ||
        (left.region === '-' && right.region === '' && left.base === 1 && right.base === 1);
      if (consecutiveAnchors && !left.offset && !right.offset) return { kind: 'consecutive_anchors' };
      if (consecutiveAnchors && left.offset > 0 && right.offset < 0)
        return { kind: 'intron', left, right };
      if (left.region === '' && right.region === '*' && right.base === 1 &&
          !left.offset && !right.offset)
        return { kind: 'coding_end', left };
    }
  }
  throw new Error('Insertion positions must be adjacent and in order');
}

function checkInsertionBoundary(boundary, related, transcriptId, site) {
  const transcript = Array.isArray(related.transcripts)
    ? related.transcripts.flatMap((group) => group?.data ?? []).find((row) => row?.id === transcriptId)
    : undefined;
  const exons = transcript?.exons;
  if (!Array.isArray(exons) || !exons.length ||
      !exons.every(range => Array.isArray(range) && range.length === 2 &&
        range.every(Number.isSafeInteger) && range[0] > 0 && range[1] >= range[0]))
    throw new Error('Exon coordinates are required to verify both insertion positions in the selected transcript');
  const leftSite = site[0];
  const rightSite = leftSite + 1;
  const insideOneExon = exons.some(([start, end]) => start <= leftSite && rightSite <= end);
  if (boundary.kind === 'consecutive_anchors') {
    if (insideOneExon) return;
    throw new Error('Insertion crosses an exon junction; confirm the adjacent genomic bases before submitting');
  }
  if (boundary.kind === 'coding_end') {
    const segments = transcript?.cds;
    if (insideOneExon && Array.isArray(segments) && segments.length &&
        segments.every((range) => Array.isArray(range) && Number.isSafeInteger(range[0]) &&
          Number.isSafeInteger(range[1]) && range[1] >= range[0]) &&
        segments.reduce((length, [start, end]) => length + end - start + 1, 0) === boundary.left.base)
      return;
  } else if (boundary.kind === 'same_anchor') {
    const anchor = leftSite - boundary.left.offset;
    if (boundary.left.offset < 0 && exons.some(([start]) => start === anchor)) {
      const previousExon = Math.max(...exons.map(([, end]) => end).filter(end => end < anchor));
      if (Number.isFinite(previousExon) && previousExon < leftSite) return;
    }
    if (boundary.left.offset >= 0 && exons.some(([, end]) => end === anchor)) {
      const nextExon = Math.min(...exons.map(([start]) => start).filter(start => start > anchor));
      if (Number.isFinite(nextExon) && rightSite < nextExon) return;
    }
  } else {
    const upstreamEnd = leftSite - boundary.left.offset;
    if (exons.some(([, end]) => end === upstreamEnd)) {
      const nextExon = Math.min(...exons.map(([start]) => start).filter(start => start > upstreamEnd));
      if (nextExon + boundary.right.offset === rightSite) return;
    }
  }
  throw new Error('Insertion positions are not confirmed adjacent in the selected transcript');
}

/** The ref/alt the platform reports for each HGVS form (anchored insertion, doubled dup). */
function expectedAlleles(variant, ref) {
  switch (variant.type) {
    case 'substitution':
      return variant.ref === ref && variant.alt.length === ref.length ? variant.alt : null;
    case 'deletion':
      return !variant.ref || variant.ref === ref ? '' : null;
    case 'duplication':
      return !variant.ref || variant.ref === ref ? ref + ref : null;
    case 'insertion':
      return ref.length === 1 ? ref + variant.inserted : null;
    case 'delins':
      return variant.alt;
    case 'inversion':
      return [...ref].reverse().map((base) => COMPLEMENT[base]).join('');
  }
  return null;
}

async function resolveTranscriptGene(client, rows, species, transcriptId, entry) {
  const candidates = new Map(
    rows.filter((row) => String(row?.species) === species && /^\d+$/.test(String(row.id)))
      .map((row) => [String(row.id), row]),
  );
  const matches = [];
  entry.transcript_checks = [];
  for (const [id, gene] of candidates) {
    const transcripts = await readTranscripts(client, id);
    const matched = transcripts.data.data.some((row) => row.id === transcriptId);
    entry.transcript_checks.push({ gene_id: id, matched, source: transcripts.source });
    if (matched) matches.push(gene);
  }
  if (matches.length !== 1) throw new Error('Transcript must match exactly one gene in the selected species');
  return matches[0];
}

// Coding-coordinate (c.) substitutions, deletions, duplications, insertions, delins and inversions.
export async function resolveVariants({
  client,
  inputs,
  directory,
  defaultSpecies,
  maxPages = 20,
}) {
  if (!Array.isArray(inputs) || !inputs.length)
    throw new Error('Expected a nonempty array of mutation/species/transcript_id objects');
  if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 1000)
    throw new Error('Specify max-pages from 1 to 1000');
  if (await readExisting(path.join(directory, 'variants.json')))
    throw new Error('Variant output already exists; use a new directory');
  const entries = [];
  const valid = [];
  const state = {
    schema_version: 1,
    operation: 'resolve',
    origin: client.origin,
    entries,
    status: 'partial',
  };
  for (const [index, input] of inputs.entries()) {
    const entry = { input_index: index + 1, input, status: 'needs_input' };
    entries.push(entry);
    let stage = 'variant_input';
    try {
      if (!input || typeof input !== 'object' || Array.isArray(input))
        throw new Error('Expected mutation/species/transcript_id object');
      const variant = parseCodingVariant(input.mutation);
      if (!variant) throw new Error(unsupportedVariantMessage(input.mutation));
      if (variant.type === 'substitution' && variant.ref === variant.alt)
        throw new Error('Replacement must differ from the reference bases');
      if (variant.ref?.length > MAX_SPAN)
        throw new Error('Reference sequence may contain at most 50 bases');
      if (variant.alt?.length > MAX_ALT || (variant.inserted?.length ?? 0) + 1 > MAX_ALT)
        throw new Error('Alternate sequence may contain at most 100 bases, including the insertion anchor');
      const boundary = variant.type === 'insertion' ? insertionBoundary(variant) : null;
      if (typeof input.transcript_id !== 'string' || !input.transcript_id.trim())
        throw new Error('Confirm the target transcript_id before resolving');
      const requestedTranscript = input.transcript_id.trim();
      const upperPrefix = variant.gene.toUpperCase();
      const upperTranscript = requestedTranscript.toUpperCase();
      const transcriptPrefix =
        upperPrefix === upperTranscript || TRANSCRIPT_PREFIX.test(variant.gene);
      if (
        transcriptPrefix &&
        upperPrefix !== upperTranscript &&
        (variant.gene.includes('.') || upperPrefix !== upperTranscript.replace(/\.\d+$/, ''))
      )
        throw new Error('HGVS transcript prefix differs from the requested transcript');
      const species = parseGeneInput(
        JSON.stringify([{ gene: variant.gene, species: input.species }]),
        'json',
        defaultSpecies,
      )[0].species;
      stage = 'variant_gene_search';
      const search = await collectPages(
        client,
        '/api/v1/search',
        {
          type: 'gene',
          keyword: variant.gene,
          filters: [{ field: 'taxonomy_id', value: species }],
        },
        { maxPages },
      );
      entry.search = search;
      if (search.status !== 'complete') {
        entry.status = search.error_detail ? 'failed' : 'partial';
        entry.issue = search.error;
        entry.error_detail = search.error_detail;
        await saveJson(path.join(directory, 'variants.json'), state);
        continue;
      }
      stage = transcriptPrefix ? 'variant_transcript_lookup' : 'variant_gene_search';
      const gene = transcriptPrefix
        ? await resolveTranscriptGene(client, search.rows, species, requestedTranscript, entry)
        : resolveGene(search.rows, variant.gene, species, true).gene;
      if (!gene) throw new Error('Gene identity unresolved; clarify species/symbol or use the website');
      const notation = input.mutation.trim();
      // 与网页前台 Variant 模式一致：已选定 gene_id 与 transcript_id 后仅传纯 c. 写法，
      // 防止后端 PasteParsing 按基因名前缀跨物种重查并覆写小鼠/大鼠 gene_id。
      const codingChange = 'c.' + notation.slice(variant.gene.length + 3);
      stage = 'variant_analysis';
      const response = await client.request('POST', '/api/v1/mutation/analyze', {
        mutation: codingChange,
        mode: 'gene',
        gene_id: String(gene.id),
        transcript_id: requestedTranscript,
      });
      entry.response = response;
      const data = response.data;
      if (data?.msg)
        throw new Error('Platform returned a parsing warning; inspect response.data.msg before using the result');
      // 后端 related.transcript_id 固定返回该基因的默认（MANE）转录本，
      // 完整可用转录本列表在 related.transcripts 中。
      if (
        String(data?.related?.id) !== String(gene.id) ||
        String(data?.related?.species) !== species ||
        !relatedHasTranscript(data?.related, requestedTranscript)
      )
        throw new Error('Resolved gene, species or transcript differs from requested input');
      const site = data.site;
      if (
        !Array.isArray(site) ||
        site.length !== 2 ||
        !site.every(Number.isSafeInteger) ||
        site[0] < 1 ||
        site[1] < site[0] ||
        site[1] - site[0] + 1 > MAX_SPAN ||
        (variant.type === 'insertion' && site[0] !== site[1])
      )
        throw new Error(
          'Expected one contiguous gene-relative range of at most 50 bases; check the website for split or long ranges',
        );
      if (boundary) checkInsertionBoundary(boundary, data.related, requestedTranscript, site);
      const ref = String(data.ref ?? '').toUpperCase();
      const alt = String(data.alt ?? '').toUpperCase();
      const sequence = String(data.related.sequence ?? '').toUpperCase();
      if (!ref || ref !== sequence.slice(site[0] - 1, site[1]))
        throw new Error('Returned reference bases do not match the returned gene sequence');
      if (!/^[ACGT]*$/.test(alt) || alt.length > MAX_ALT || alt !== expectedAlleles(variant, ref))
        throw new Error('Resolved alleles or reference sequence do not match the original input');
      if (ref === alt) throw new Error('Alternate sequence must differ from the reference sequence');
      entry.status = 'complete';
      delete entry.error_detail;
      entry.resolved = {
        input_index: index + 1,
        label: String(input.label || `row-${index + 1}: ${input.mutation}`),
        gene_id: String(gene.id),
        gene_name: gene.name,
        transcript_id: requestedTranscript,
        variant_type: variant.type,
        gene_pos: String(site[0]),
        ref,
        alt,
        ...(variant.type === 'deletion' ? { deletion_confirmed: true } : {}),
      };
      valid.push(entry.resolved);
    } catch (error) {
      entry.status = error.kind ? 'failed' : 'needs_input';
      entry.issue = error.kind || error.message;
      entry.error_detail = errorDetail(error, stage);
    }
    await saveJson(path.join(directory, 'variants.json'), state);
  }
  state.status = valid.length === entries.length ? 'complete' : 'partial';
  state.ready_count = valid.length;
  await saveJson(path.join(directory, 'variants.json'), state);
  await saveJson(path.join(directory, 'resolved-inputs.json'), {
    validation: {
      coordinate_system: 'icyagen_gene_relative',
      confirmed: true,
      source_url: client.origin + '/api/v1/mutation/analyze',
      checked_at: new Date().toISOString(),
    },
    inputs: valid,
  });
  return state;
}
