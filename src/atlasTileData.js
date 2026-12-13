export const atlasBounds = [[52.05, 36.2], [60.85, 53.5]];

// Project coordinates once into Leaflet's 256-pixel world at zoom zero.
const halfWorld = 128;
const groundColor = '#2d404d';
const radians = Math.PI / 180;
const cellKey = (x, y) => y * 256 + x;
const worldX = (lng) => (1 + lng / 180) * halfWorld;
const worldY = (lat) => (1 - Math.asinh(Math.tan(lat * radians)) / Math.PI) * halfWorld;
const overlaps = (a, b) => a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;

function indexGeometry(geometry, style) {
  const cells = new Map();
  const fill = geometry.type === 'MultiPolygon';
  for (const coordinates of geometry.coordinates) {
    const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const paths = (fill ? coordinates : [coordinates]).map((ring) => {
      const points = new Float64Array(ring.length * 2);
      for (let i = 0; i < ring.length; i += 1) {
        const [lng, lat] = ring[i];
        const x = worldX(lng);
        const y = worldY(lat);
        points[i * 2] = x;
        points[i * 2 + 1] = y;
        bounds.left = Math.min(bounds.left, x);
        bounds.right = Math.max(bounds.right, x);
        bounds.top = Math.min(bounds.top, y);
        bounds.bottom = Math.max(bounds.bottom, y);
      }
      return points;
    });
    const shape = { bounds, paths };
    for (let y = Math.floor(bounds.top); y <= Math.floor(bounds.bottom); y += 1) {
      for (let x = Math.floor(bounds.left); x <= Math.floor(bounds.right); x += 1) {
        const key = cellKey(x, y);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(shape);
      }
    }
  }
  return { cells, fill, ...style };
}

async function loadJSON(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Не удалось загрузить файл карты');
  return response.json();
}

export async function loadAtlasTiles(mapFiles, signal) {
  const [geometry, roads] = await Promise.all([
    loadJSON(mapFiles + 'atlas-geometry.json', signal),
    loadJSON(mapFiles + 'atlas-roads.json', signal).catch(() => null),
  ]);
  const layers = [
    indexGeometry(geometry.cover, { color: '#253942' }),
    indexGeometry(geometry.settlements, { color: '#3a4955' }),
    indexGeometry(geometry.rivers.local, { color: '#4d7389', weight: 0.8, opacity: 0.72, minZoom: 8 }),
    indexGeometry(geometry.rivers.main, { color: '#5188a3', weight: 1.3, opacity: 0.82 }),
    indexGeometry(geometry.water, { color: '#122d43' }),
  ];
  if (roads) {
    layers.push(
      indexGeometry(roads.local, { color: '#82919c', weight: 0.95, opacity: 0.66, minZoom: 9 }),
      indexGeometry(roads.main, {
        color: '#ba9b69',
        strokeAtZoom: (zoom) => ({ weight: zoom >= 11 ? 1.8 : zoom >= 9 ? 1.25 : 0.9, opacity: zoom >= 9 ? 0.78 : 0.54 }),
      }),
    );
  }
  return { layers, boundary: geometry.boundary, places: geometry.places };
}

export async function loadStationTiles(mapFiles, id, signal) {
  const { bounds, layers, labels } = await loadJSON(mapFiles + 'detail/' + id + '.json', signal);
  const [[south, west], [north, east]] = bounds;
  const localRoads = indexGeometry(layers.roads, { opacity: 1 });
  const mainRoads = indexGeometry(layers.mainRoads, { opacity: 1 });
  return {
    bounds,
    labels,
    footprint: { left: worldX(west), top: worldY(north), right: worldX(east), bottom: worldY(south) },
    layers: [
      indexGeometry(layers.settlements, { color: '#3a4955' }),
      indexGeometry(layers.cover, { color: '#253942' }),
      indexGeometry(layers.waterways, { color: '#5084a1', weight: 1.2, opacity: 1 }),
      indexGeometry(layers.water, { color: '#122d43' }),
      indexGeometry(layers.paths, { color: '#82817b', weight: 1, opacity: 1 }),
      { ...localRoads, color: '#1d2933', weight: 2.8 },
      { ...localRoads, color: '#8795a0', weight: 1.25 },
      { ...mainRoads, color: '#574f43', weight: 3.5 },
      { ...mainRoads, color: '#d2ac70', weight: 1.95 },
    ],
  };
}

function appendShapes(context, layer, bounds, scale, left, top) {
  const visited = new Set();
  for (let y = Math.floor(bounds.top); y <= Math.floor(bounds.bottom); y += 1) {
    for (let x = Math.floor(bounds.left); x <= Math.floor(bounds.right); x += 1) {
      const shapes = layer.cells.get(cellKey(x, y));
      if (!shapes) continue;
      for (const shape of shapes) {
        if (visited.has(shape)) continue;
        visited.add(shape);
        if (!overlaps(bounds, shape.bounds)) continue;
        for (const points of shape.paths) {
          if (!points.length) continue;
          context.moveTo(points[0] * scale - left, points[1] * scale - top);
          for (let i = 2; i < points.length; i += 2) {
            context.lineTo(points[i] * scale - left, points[i + 1] * scale - top);
          }
          if (layer.fill) context.closePath();
        }
      }
    }
  }
}

function tileProjection({ x, y, z, size }) {
  const scale = 2 ** z;
  const left = x * size;
  const top = y * size;
  return {
    scale, left, top,
    bounds: {
      left: (left - 3) / scale,
      top: (top - 3) / scale,
      right: (left + size + 3) / scale,
      bottom: (top + size + 3) / scale,
    },
  };
}

function paintLayers(context, layers, zoom, { scale, left, top, bounds }) {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const layer of layers) {
    if (zoom < (layer.minZoom ?? 0)) continue;
    context.beginPath();
    appendShapes(context, layer, bounds, scale, left, top);
    if (layer.fill) {
      context.globalAlpha = 1;
      context.fillStyle = layer.color;
      context.fill('nonzero');
    } else {
      const { weight, opacity } = layer.strokeAtZoom?.(zoom) ?? layer;
      context.globalAlpha = opacity;
      context.strokeStyle = layer.color;
      context.lineWidth = weight;
      context.stroke();
    }
  }
}

export function paintAtlasTile(context, layers, tile) {
  context.save();
  context.scale(tile.pixelRatio, tile.pixelRatio);
  context.globalAlpha = 1;
  context.fillStyle = groundColor;
  context.fillRect(0, 0, tile.size, tile.size);
  paintLayers(context, layers, tile.z, tileProjection(tile));
  context.restore();
}

export function paintStationTile(context, stations, tile) {
  const { size, pixelRatio, z } = tile;
  const projection = tileProjection(tile);
  const nearby = [...stations.values()].filter(({ footprint }) => overlaps(projection.bounds, footprint));
  if (!nearby.length) return;
  const pixels = size * pixelRatio;
  const scratch = nearby.length > 1
    ? typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(pixels, pixels)
      : Object.assign(document.createElement('canvas'), { width: pixels, height: pixels })
    : null;
  const target = scratch ? scratch.getContext('2d') : context;

  for (const { footprint, layers } of nearby) {
    const x = footprint.left * projection.scale - projection.left;
    const y = footprint.top * projection.scale - projection.top;
    const width = (footprint.right - footprint.left) * projection.scale;
    const height = (footprint.bottom - footprint.top) * projection.scale;
    if (scratch) target.clearRect(0, 0, pixels, pixels);
    target.save();
    target.scale(pixelRatio, pixelRatio);
    target.fillStyle = groundColor;
    target.fillRect(x, y, width, height);
    paintLayers(target, layers, z, projection);

    // Fade the detail plan into the regional map at its edges.
    const radiusX = width / 2;
    const radiusY = height / 2;
    const centerX = x + radiusX;
    const centerY = y + radiusY;
    target.globalAlpha = 1;
    target.globalCompositeOperation = 'destination-in';
    target.translate(centerX, centerY);
    target.scale(radiusX, radiusY);
    const fade = target.createRadialGradient(0, 0, 0.68, 0, 0, 1);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    target.fillStyle = fade;
    target.fillRect(-centerX / radiusX, -centerY / radiusY, size / radiusX, size / radiusY);
    target.restore();
    if (scratch) context.drawImage(scratch, 0, 0);
  }
}
