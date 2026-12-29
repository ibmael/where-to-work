/* The map under the companies: the aerial photo that the site uses, with the names of streets and places over it. */
const LIGHT = { 'text-color': '#fff', 'text-halo-color': 'rgba(8,12,10,0.85)', 'text-halo-width': 1.5 };

export const mapStyle = lang => {
  const name = [
    'coalesce',
    ['get', `name:${lang}`],
    ...(lang === 'en' ? [['get', 'name:latin']] : []),
    ['get', 'name'],
  ];
  const streets = (id, minzoom, classes) => ({
    id,
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'transportation_name',
    minzoom,
    filter: ['match', ['get', 'class'], classes, true, false],
    layout: {
      'symbol-placement': 'line',
      'text-field': name,
      'text-font': ['Noto Sans Regular'],
      'text-rotation-alignment': 'map',
      'text-size': 13,
    },
    paint: LIGHT,
  });
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      aerial: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      },
      openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    layers: [
      // the colour of the desert, seen until a photo arrives
      { id: 'ground', type: 'background', paint: { 'background-color': '#75624d' } },
      { id: 'aerial', type: 'raster', source: 'aerial', paint: { 'raster-brightness-max': 0.93 } },
      streets('minor-names', 15, ['minor', 'service', 'track']),
      streets('major-names', 12.2, ['primary', 'secondary', 'tertiary', 'trunk']),
      {
        id: 'places',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        maxzoom: 14,
        layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-max-width': 8 },
        paint: LIGHT,
      },
    ],
  };
};
