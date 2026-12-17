import { readFileSync } from 'node:fs';

const schema = JSON.parse(
  readFileSync(new URL('../../resources/diagram.schema.json', import.meta.url), 'utf8'),
);

// Read only the vocabulary used by our bundled schema. Never resolve external
// references or transfer arbitrary input metadata to the shareable document.
function check(value, rule, path) {
  const spec = rule.$ref ? { ...schema.$defs[rule.$ref.split('/').at(-1)], ...rule } : rule;
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  const types = [spec.type].flat();
  if (!types.includes(type) && !(types.includes('integer') && Number.isSafeInteger(value)))
    throw Error(path + ' expects ' + types.join(' or '));
  if (spec.enum && !spec.enum.includes(value)) throw Error(path + ' expects ' + spec.enum.join(' or '));
  if (type === 'object') {
    for (const key of spec.required ?? [])
      if (!Object.hasOwn(value, key)) throw Error(path + ' missing ' + key);
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(spec.properties, key)) throw Error('Unexpected field at ' + path + '.' + key);
      check(value[key], spec.properties[key], path + '.' + key);
    }
  } else if (type === 'array') {
    if (value.length < (spec.minItems ?? 0) || value.length > (spec.maxItems ?? Infinity))
      throw Error('Invalid length at ' + path);
    value.forEach((item, i) => check(item, spec.items, path + '[' + i + ']'));
  } else if (type === 'string') {
    if (value.length < (spec.minLength ?? 0) || (spec.pattern && !new RegExp(spec.pattern).test(value)))
      throw Error('Invalid text at ' + path);
  } else if (type === 'number' && value < spec.minimum) throw Error('Value too small at ' + path);
}
export function readInput(raw) {
  // Computed fields can be present when revising a previously rendered map.
  const input = structuredClone(raw);
  if (input && typeof input === 'object') {
    delete input.quality;
    for (const [list, fields] of [
      ['nodes', ['bounds']],
      ['regions', ['bounds']],
      ['edges', ['points', 'labelAnchor', 'route']],
    ]) {
      if (Array.isArray(input[list]))
        for (const item of input[list]) for (const key of fields) delete item?.[key];
    }
  }
  check(input, schema, 'diagram');
  return input;
}
