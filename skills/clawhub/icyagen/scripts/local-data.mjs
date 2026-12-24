const SPECIES = new Map([
  ['9606', '9606'],
  ['human', '9606'],
  ['人', '9606'],
  ['人类', '9606'],
  ['10090', '10090'],
  ['mouse', '10090'],
  ['小鼠', '10090'],
  ['10116', '10116'],
  ['rat', '10116'],
  ['大鼠', '10116'],
]);

function normalizeSpecies(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' && typeof value !== 'number')
    throw new TypeError('Species must be a string or numeric taxonomy ID');
  const normalized = SPECIES.get(String(value).trim().toLowerCase());
  if (!normalized) throw new TypeError(`Unsupported species: ${String(value)}`);
  return normalized;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [],
    field = '',
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (char === '\r' && text[i + 1] === '\n') {
        field += '\n';
        i++;
      } else field += char;
      continue;
    }
    if (closed) {
      if (char === delimiter) {
        row.push(field);
        field = '';
        closed = false;
      } else if (char === '\r' || char === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        closed = false;
        if (char === '\r' && text[i + 1] === '\n') i++;
      } else throw new TypeError('Unexpected character after a quoted field');
    } else if (char === '"') {
      if (field.length) throw new TypeError('Quote inside an unquoted field');
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\r' || char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (char === '\r' && text[i + 1] === '\n') i++;
    } else field += char;
  }
  if (quoted) throw new TypeError('Unclosed quoted field');
  if (closed || field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function rowsFromDelimited(text, delimiter, defaultSpecies) {
  const table = parseDelimited(text, delimiter);
  const nonempty = table.filter((row) => row.some((cell) => cell.trim() !== ''));
  if (!nonempty.length) throw new TypeError('Input is empty');
  const headers = nonempty[0].map((cell) => cell.trim().toLowerCase());
  const geneColumn = headers.findIndex((name) => ['gene', 'symbol', 'id'].includes(name));
  if (geneColumn < 0) throw new TypeError('CSV/TSV requires a gene, symbol, or id column');
  const speciesColumn = headers.indexOf('species');
  const width = headers.length;
  if (nonempty.some((row) => row.length !== width))
    throw new TypeError('CSV/TSV rows have inconsistent column counts');
  return nonempty.slice(1).map((row) => ({
    gene: row[geneColumn],
    species:
      speciesColumn < 0 || row[speciesColumn].trim() === '' ? defaultSpecies : row[speciesColumn],
  }));
}

function normalizeRows(entries, defaultSpecies) {
  if (!entries.length) throw new TypeError('Input contains no genes');
  const fallback = normalizeSpecies(defaultSpecies);
  return entries.map((entry, index) => {
    let gene, species;
    if (typeof entry === 'string' || (typeof entry === 'number' && Number.isFinite(entry))) {
      gene = String(entry).trim();
    } else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const keys = Object.keys(entry);
      if (keys.some((key) => !['gene', 'species'].includes(key)) || !('gene' in entry))
        throw new TypeError('JSON gene objects may contain only gene and species');
      if (
        typeof entry.gene !== 'string' &&
        !(typeof entry.gene === 'number' && Number.isFinite(entry.gene))
      )
        throw new TypeError('Gene must be a string or numeric ID');
      gene = String(entry.gene).trim();
      species = entry.species;
    } else throw new TypeError('Each gene must be a string, numeric ID, or gene/species object');
    if (!gene) throw new TypeError(`Gene at input index ${index + 1} is empty`);
    const normalizedSpecies = normalizeSpecies(species) ?? fallback;
    if (!normalizedSpecies)
      throw new TypeError(`Species is required for gene at input index ${index + 1}`);
    return { input_index: index + 1, input: gene, species: normalizedSpecies };
  });
}

export function parseGeneInput(text, format = 'text', defaultSpecies) {
  if (typeof text !== 'string') throw new TypeError('Input must be text');
  const source = text.replace(/^\uFEFF/, '');
  if (!source.trim()) throw new TypeError('Input is empty');
  const kind = String(format).toLowerCase().replace(/^\./, '');
  if (kind === 'text' || kind === 'txt') {
    const genes = source
      .split(/\r\n|\n|\r/)
      .map((line) => line.trim())
      .filter(Boolean);
    return normalizeRows(
      genes.map((gene) => ({ gene })),
      defaultSpecies,
    );
  }
  if (kind === 'json') {
    let value;
    try {
      value = JSON.parse(source);
    } catch {
      throw new TypeError('Invalid JSON input');
    }
    if (!Array.isArray(value)) throw new TypeError('JSON input must be an array');
    return normalizeRows(value, defaultSpecies);
  }
  if (kind === 'csv' || kind === 'tsv') {
    return normalizeRows(
      rowsFromDelimited(source, kind === 'csv' ? ',' : '\t', defaultSpecies),
      defaultSpecies,
    );
  }
  throw new TypeError(`Unsupported input format: ${format}`);
}

function csvCell(value) {
  const isNumber = typeof value === 'number' && Number.isFinite(value);
  let text =
    value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  if (!isNumber && text !== '+' && text !== '-' && /^[\s]*[=+\-@\t\r\n]/.test(text))
    text = "'" + text;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows, columns) {
  if (
    !Array.isArray(rows) ||
    !Array.isArray(columns) ||
    columns.some((column) => typeof column !== 'string')
  )
    throw new TypeError('rows and string column names are required');
  return [columns, ...rows.map((row) => columns.map((column) => row?.[column]))]
    .map((record) => record.map(csvCell).join(','))
    .join('\r\n');
}
