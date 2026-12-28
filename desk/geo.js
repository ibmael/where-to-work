/* Distances and GeoJSON. */
/** Close enough inside one city, and much cheaper than the exact formula. */
export const metres = ([a, b], [c, d]) =>
  Math.hypot((a - c) * 111320 * Math.cos((b * Math.PI) / 180), (b - d) * 111320);
export const fc = f => ({ type: 'FeatureCollection', features: f }),
  ft = (geometry, properties = {}) => ({ type: 'Feature', geometry, properties });
