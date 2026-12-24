import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readTranscripts, SITES } from './api.mjs';
import { readExisting, saveJson } from './genes.mjs';

const HOSTS = new Set([
  ...Object.values(SITES).map((origin) => new URL(origin).hostname),
  'www.cyagen.cn',
  'www.cyagen.com',
  'www.cyagen.jp',
  'www.cyagen.kr',
  'web.cdn.cyagen.com',
  'rdgta.cdn.cyagen.com',
]);
const MAX_BYTES = 30 * 1024 * 1024;

function fileType(bytes) {
  if (bytes.subarray(0, 5).toString() === '%PDF-') return 'pdf';
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'jpg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP')
    return 'webp';
  if (bytes.subarray(0, 4).equals(Buffer.from('504b0304', 'hex'))) {
    if (bytes.includes(Buffer.from('xl/workbook.xml'))) return 'xlsx';
    if (bytes.includes(Buffer.from('word/document.xml'))) return 'docx';
    return 'zip';
  }
  const head = bytes.toString('utf8', 0, 256).replace(/^\uFEFF/, '').trimStart();
  if (
    /^LOCUS\s/.test(head) &&
    /\n\/\/\s*$/.test(bytes.toString('utf8', Math.max(0, bytes.length - 256)))
  )
    return 'gb';
  return null;
}

export async function downloadAssets(input, directory, fetcher = globalThis.fetch) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 20)
    throw new Error('Provide 1–20 visible public file URLs');
  const sources = input.map((value) => {
    if (typeof value !== 'string') throw new Error('Each asset must be an absolute URL');
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      !HOSTS.has(url.hostname)
    )
      throw new Error('Asset URL must use a supported public iCyagen or Cyagen HTTPS host');
    return url;
  });
  const filename = path.join(directory, 'assets.json');
  if (await readExisting(filename)) throw new Error('Use a new output directory for assets');
  await mkdir(directory, { recursive: true });
  const records = [];
  for (const [index, url] of sources.entries()) {
    // Signed query parameters are used for this download only.
    const record = { input_index: index + 1, source_url: url.origin + url.pathname };
    try {
      const response = await fetcher(url, {
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(25000),
      });
      if (
        !response.ok ||
        !response.body ||
        Number(response.headers.get('content-length')) > MAX_BYTES
      ) {
        await response.body?.cancel();
        throw new Error(`Download response unavailable or exceeds size limit (${response.status})`);
      }
      const chunks = [];
      let size = 0;
      for await (const bytes of response.body) {
        size += bytes.length;
        if (size > MAX_BYTES) throw new Error('Download exceeds size limit');
        chunks.push(bytes);
      }
      const bytes = Buffer.concat(chunks, size);
      const extension = fileType(bytes);
      if (!extension) throw new Error('Unsupported file format or an error page');
      const file = `asset-${index + 1}.${extension}`;
      await writeFile(path.join(directory, file), bytes, { flag: 'wx', mode: 0o600 });
      Object.assign(record, {
        status: 'complete',
        file,
        bytes: size,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    } catch (error) {
      Object.assign(record, { status: 'failed', error: error.message });
    }
    records.push(record);
    await saveJson(filename, { records });
  }
  const failed = records.filter(record => record.status === 'failed').map(record => record.input_index);
  return {
    status: failed.length ? 'partial' : 'complete',
    filename,
    ...(failed.length ? { failed_input_indices: failed } : {}),
  };
}

function stripQuery(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.origin + url.pathname;
  } catch {
    return null;
  }
}

export async function downloadGenbank({
  client,
  geneId,
  transcript,
  type,
  directory,
  fetcher = globalThis.fetch,
}) {
  if (!/^\d+$/.test(geneId ?? '') || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(transcript ?? ''))
    throw new Error('Specify a numeric gene ID and exact transcript identifier');
  if (!['mRNA', 'Protein'].includes(type))
    throw new Error('Specify genbank type: mRNA, Protein');
  const filename = path.join(directory, `genbank-${geneId}.json`);
  if (await readExisting(filename))
    throw new Error('Result file already exists; use a new output directory');

  const transcripts = await readTranscripts(client, geneId);
  const transcriptIds = transcripts.data.data.map((row) => row.id);
  const matchedTranscript = transcripts.data.data.find((row) => row.id === transcript);
  const expectedAccession = type === 'Protein' ? matchedTranscript?.protein_id : transcript;
  const state = {
    schema_version: 1,
    operation: 'genbank',
    origin: client.origin,
    id: geneId,
    transcript,
    type,
    transcript_lookup: {
      transcript_id: transcript,
      matched: Boolean(matchedTranscript),
      source: transcripts.source,
      ...(matchedTranscript ? {} : { available_transcripts: transcriptIds }),
    },
  };
  if (!matchedTranscript || (type === 'Protein' && !expectedAccession)) {
    state.status = 'needs_input';
    if (matchedTranscript) state.error = 'protein_accession_unavailable';
    await saveJson(filename, state);
    return { status: state.status, filename };
  }

  const response = await client.request('POST', '/api/v1/sequences/entrance', {
    id: geneId,
    transcript_id: transcript,
    type,
  });
  const fileGb = response.data?.file_gb;
  Object.assign(state, {
    source: response.source,
    file_gb_url: stripQuery(fileGb),
    file_text_url: stripQuery(response.data?.file_text),
  });
  if (typeof fileGb !== 'string' || !fileGb.startsWith('https://')) {
    Object.assign(state, { status: 'partial', error: 'genbank_link_unavailable' });
    await saveJson(filename, state);
    return { status: state.status, filename };
  }

  const download = await downloadAssets([fileGb], directory, fetcher);
  const manifest = await readExisting(download.filename);
  const record = manifest?.records?.[0];
  let gbCheck = null;
  let gbFile;
  if (record?.status === 'complete' && record.file?.endsWith('.gb')) {
    gbFile = path.join(directory, record.file);
    const content = await readFile(gbFile, 'utf8');
    const head = content.slice(0, 256).replace(/^\uFEFF/, '').trimStart();
    const tail = content.slice(Math.max(0, content.length - 256));
    const origin = /^ORIGIN\b[^\r\n]*\r?\n([\s\S]*?)^\/\/[^\S\r\n]*$/m.exec(content);
    const sequence = origin?.[1].replace(/[\s\d]/g, '') ?? '';
    const locusLength = /^LOCUS\b[^\r\n]*?[ \t](\d+)[ \t]+(?:bp|aa)\b/.exec(head)?.[1];
    gbCheck = {
      file: gbFile,
      bytes: record.bytes,
      sha256: record.sha256,
      has_locus: /^LOCUS\s/.test(head),
      has_origin: /^ORIGIN\b/m.test(content),
      has_sequence: /^[A-Za-z*]+$/.test(sequence),
      has_terminator: /\n\/\/\s*$/.test(tail),
      sequence_length: sequence.length,
      declared_length: locusLength ? Number(locusLength) : null,
      accession: /^VERSION[ \t]+(\S+)/m.exec(content)?.[1] ?? null,
      expected_accession: expectedAccession,
    };
  }
  const complete = Boolean(gbCheck?.has_locus && gbCheck.has_sequence && gbCheck.has_terminator &&
    gbCheck.sequence_length === gbCheck.declared_length &&
    gbCheck.accession === expectedAccession);
  Object.assign(state, {
    assets_manifest: download.filename,
    ...(gbCheck ? { gb_check: gbCheck } : {}),
    status: complete ? 'complete' : 'partial',
    ...(complete ? {} : { error: gbCheck ? 'genbank_file_unverified' : record?.error || 'genbank_download_failed' }),
  });
  await saveJson(filename, state);
  return {
    status: state.status,
    filename,
    ...(complete ? { gb_file: gbFile } : {}),
    assets_manifest: download.filename,
  };
}
