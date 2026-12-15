// Dependency-free validator for the JSON-schema keywords used by manifest v1.
export function validateAgainstSchema(value, schema, path = '$') {
  const fail = message => { throw new Error(path + ': ' + message); };
  if (schema.const !== undefined && value !== schema.const) fail('unexpected value');
  if (schema.enum && !schema.enum.includes(value)) fail('unsupported value');
  if (schema.type) {
    const kinds = [].concat(schema.type);
    if (!kinds.some(kind => kind === 'null' ? value === null : kind === 'integer' ? Number.isSafeInteger(value) : kind === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value) : typeof value === kind)) fail('invalid type');
  }
  if (typeof value === 'string') {
    if (schema.minLength != null && value.trim().length < schema.minLength) fail('value is required');
    if (schema.maxLength != null && value.length > schema.maxLength) fail('value is too long');
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) fail('invalid format');
  }
  if (typeof value === 'number' && schema.minimum != null && value < schema.minimum) fail('value is too small');
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of schema.required || []) if (!Object.hasOwn(value,key)) fail('missing ' + key);
    for (const [key, child] of Object.entries(value)) {
      if (!schema.properties?.[key]) { if (schema.additionalProperties === false) fail('unknown field ' + key); }
      else validateAgainstSchema(child,schema.properties[key],path + '.' + key);
    }
  }
  return value;
}
