// Public registry contains only reviewed and approved assets. Keep empty until publication is authorised.
export const publishedRegistry = Object.freeze([]);

export function availableVideos(records, exercise, legacyIndex, allowDrafts = false) {
  if (!Array.isArray(records) || typeof exercise !== 'string' || !Number.isInteger(legacyIndex) || legacyIndex < 0) return [];
  return records.filter(record => record && record.exercise === exercise &&
    record.legacyIndex === legacyIndex &&
    (record.status === 'approved' || (allowDrafts && record.status === 'private-draft')) &&
    ['quick', 'extended', 'variation'].includes(record.kind) &&
    /^\/media\/[a-z0-9-]+\.mp4$/.test(record.src) &&
    /^\/media\/[a-z0-9-]+\.vtt$/.test(record.captions));
}
