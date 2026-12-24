import { humanCytobandReference, humanCytobands } from './human-cytobands.mjs';

const rodentAssemblies = new Map([['10090', 'GRCm39'], ['10116', 'GRCr8']]);

export function checkGeneCytoband({ data, source }) {
  const assembly = typeof data?.version === 'string' ? data.version.trim() : '';
  const result = {
    assembly: assembly || null,
    coordinate_source: source?.url ?? null,
    bands: [],
  };
  const unverified = (reason) => ({ ...result, status: 'unverified', reason });
  if (!data?.species) return unverified('missing_species');
  const species = String(data.species);
  const human = species === '9606';
  const rodentAssembly = rodentAssemblies.get(species);
  if (!human && !rodentAssembly) return unverified('unsupported_species');
  if (!assembly) return unverified('missing_assembly');
  const supportedAssembly = human ? /^GRCh38(?:\.p[1-9]\d*)?$/.test(assembly) : assembly === rodentAssembly;
  if (!supportedAssembly) return unverified('unsupported_assembly');
  result.method = human ? 'interval_overlap' : 'gene_start';
  result.reference = human ? humanCytobandReference : {
    name: 'iCyagen gene detail chromosome bands',
    url: result.coordinate_source,
  };

  const placements = [];
  for (const group of Array.isArray(data.genetics) ? data.genetics : []) {
    const chromosome = group?.chromosome;
    if (!chromosome) continue;
    if (!human) {
      placements.push({ chromosome, range: chromosome.range });
      continue;
    }
    const targets = group?.attachments?.data;
    if (!Array.isArray(targets)) continue;
    for (const target of targets) {
      if (target?.target === true && String(target.id) === String(data.id)) {
        placements.push({ chromosome, range: target.range });
      }
    }
  }
  if (!placements.length) return unverified('missing_coordinates');
  if (placements.length > 1) return unverified('ambiguous_coordinates');

  const [{ chromosome, range }] = placements;
  if (!chromosome?.name || range?.start == null || range?.end == null)
    return unverified('missing_coordinates');
  if (![range.start, range.end].every((value) => Number.isSafeInteger(value) && value >= 1))
    return unverified('invalid_coordinates');

  result.chromosome = 'chr' + String(chromosome.name).replace(/^chr/i, '').toUpperCase();
  result.start = Math.min(range.start, range.end);
  result.end = Math.max(range.start, range.end);
  result.coordinate_system = '1-based-inclusive';
  const chromosomeLabel = result.chromosome.slice(3);

  if (!human) {
    if (!Array.isArray(chromosome.data) || !chromosome.data.length)
      return unverified('missing_band_reference');
    // The gene page highlights the first inclusive match for the chart's start coordinate.
    const match = chromosome.data.find((band) =>
      Number.isSafeInteger(band?.range?.start) && Number.isSafeInteger(band?.range?.end) &&
      band.range.start <= range.start && range.start <= band.range.end);
    if (!match) return unverified('no_band_at_gene_start');
    if (typeof match.id !== 'string' || !match.id.trim()) return unverified('invalid_band_label');
    return { ...result, bands: [chromosomeLabel + match.id.trim()], status: 'single_band' };
  }

  const referenceBands = humanCytobands[result.chromosome];
  if (!referenceBands) return unverified('unsupported_chromosome');
  if (result.end > referenceBands.at(-1)[1]) return unverified('coordinates_out_of_bounds');

  // Convert just the start to compare the iCyagen interval with UCSC's half-open intervals.
  const start = result.start - 1;
  result.bands = referenceBands
    .filter(([bandStart, bandEnd]) => start < bandEnd && bandStart < result.end)
    .map(([, , band]) => chromosomeLabel + band);
  return { ...result, status: result.bands.length === 1 ? 'single_band' : 'multiple_bands' };
}
