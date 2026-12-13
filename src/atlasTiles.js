import L from 'leaflet';
import { atlasBounds, loadAtlasTiles, loadStationTiles, paintAtlasTile, paintStationTile } from './atlasTileData';

const NearbyTiles = L.GridLayer.extend({
  _getTiledPixelBounds(center) {
    const bounds = L.GridLayer.prototype._getTiledPixelBounds.call(this, center);
    // Leaflet's keepBuffer retains old tiles. Also request nearby tiles ahead of a drag.
    const margin = L.point(128, 128);
    return L.bounds(bounds.min.subtract(margin), bounds.max.add(margin));
  },
});

export default function createAtlasTiles(map, mapFiles, signal, onReady, onStationReady) {
  const size = 256;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  L.imageOverlay(mapFiles + 'atlas-overview.webp', atlasBounds, {
    pane: 'atlasBackdrop', alt: '', interactive: false,
  }).addTo(map);
  const options = { tileSize: size, updateWhenIdle: false, updateInterval: 30, keepBuffer: 3, noWrap: true };
  const grid = L.gridLayer({ ...options, pane: 'atlasGeography' });
  const nearbyGrid = new NearbyTiles({ ...options, pane: 'atlasNearby', minZoom: 13, maxNativeZoom: 12, keepBuffer: 1 });
  const detailGrid = L.gridLayer({ ...options, pane: 'atlasCloseup', minZoom: 13 });
  const pending = new Map();
  const rendering = new Set();
  const tileIds = new WeakMap();
  const stationIds = new Set();
  const stationLayers = new Map();
  let nextId = 0;
  let layers;
  let worker;
  let usingFallback = false;

  function showTiles({ boundary, places }) {
    if (signal.aborted) return;
    if (map.hasLayer(grid)) {
      grid.redraw();
      nearbyGrid.redraw();
    } else {
      grid.addTo(map);
      nearbyGrid.addTo(map);
      onReady(boundary, places);
    }
  }

  function showStation(id, bounds, labels) {
    if (signal.aborted) return;
    if (bounds) {
      if (map.hasLayer(detailGrid)) detailGrid.redraw();
      else detailGrid.addTo(map);
    } else {
      stationIds.delete(id);
    }
    onStationReady(id, bounds, labels);
  }

  async function loadStationOnMainThread(id) {
    try {
      const station = await loadStationTiles(mapFiles, id, signal);
      if (signal.aborted) return;
      stationLayers.set(id, station);
      showStation(id, station.bounds, station.labels);
    } catch {
      showStation(id);
    }
  }

  function requestStation(id) {
    if (stationIds.has(id) || signal.aborted) return;
    stationIds.add(id);
    if (worker) worker.postMessage({ stationId: id });
    else loadStationOnMainThread(id);
  }

  async function loadOnMainThread() {
    if (usingFallback || signal.aborted) return;
    usingFallback = true;
    worker?.terminate();
    worker = undefined;
    rendering.clear();
    pending.clear();
    for (const id of stationIds) loadStationOnMainThread(id);
    try {
      const atlas = await loadAtlasTiles(mapFiles, signal);
      layers = atlas.layers;
      showTiles(atlas);
    } catch {
      // The stations and satellite layer remain available if the atlas files cannot be loaded.
    }
  }

  function renderNextTiles() {
    if (!worker || rendering.size >= 3 || !pending.size) return;
    const zoom = Math.round(map.getZoom());
    // Queue the current scale first and keep only a few tiles in flight.
    const queued = [...pending].filter(([id]) => !rendering.has(id));
    const current = queued.filter(([, { tile }]) => tile.z === zoom);
    const ready = current.length ? current : queued;
    for (const [id, { tile }] of ready.slice(0, 3 - rendering.size)) {
      rendering.add(id);
      worker.postMessage({ id, tile });
    }
  }

  function createTile({ x, y, z }, done, detail, ratio = pixelRatio) {
    const canvas = L.DomUtil.create('canvas');
    canvas.width = canvas.height = size * ratio;
    const id = nextId++;
    const tile = { x, y, z, size, pixelRatio: ratio, detail };
    tileIds.set(canvas, id);
    pending.set(id, { canvas, done, tile });
    if (worker) renderNextTiles();
    else {
      requestAnimationFrame(() => {
        if (!pending.delete(id)) return;
        const context = canvas.getContext('2d');
        if (detail) paintStationTile(context, stationLayers, tile);
        else paintAtlasTile(context, layers, tile);
        done(null, canvas);
      });
    }
    return canvas;
  }
  grid.createTile = (coordinates, done) => createTile(coordinates, done, false);
  nearbyGrid.createTile = (coordinates, done) => createTile(coordinates, done, false, 1);
  detailGrid.createTile = (coordinates, done) => createTile(coordinates, done, true);
  for (const layer of [grid, nearbyGrid, detailGrid]) {
    layer.on('tileunload', ({ tile }) => pending.delete(tileIds.get(tile)));
  }

  signal.addEventListener('abort', () => {
    worker?.terminate();
    pending.clear();
    rendering.clear();
  }, { once: true });

  if (typeof Worker === 'function' && typeof window.OffscreenCanvas?.prototype.transferToImageBitmap === 'function') {
    try {
      worker = new Worker(new URL('./atlasTiles.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        if (data.stationId) showStation(data.stationId, data.bounds, data.labels);
        else if (data.failed) loadOnMainThread();
        else if (data.boundary) showTiles(data);
        else {
          rendering.delete(data.id);
          const entry = pending.get(data.id);
          pending.delete(data.id);
          if (entry) {
            entry.canvas.getContext('2d').drawImage(data.image, 0, 0);
            entry.done(null, entry.canvas);
          }
          data.image.close();
          renderNextTiles();
        }
      };
      worker.onerror = (error) => {
        error.preventDefault();
        loadOnMainThread();
      };
      worker.postMessage({ mapFiles });
    } catch {
      loadOnMainThread();
    }
  } else {
    loadOnMainThread();
  }
  return requestStation;
}
