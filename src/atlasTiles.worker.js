import { loadAtlasTiles, loadStationTiles, paintAtlasTile, paintStationTile } from './atlasTileData';

let layers;
let mapFiles;
const stations = new Map();

self.onmessage = async ({ data }) => {
  if (data.mapFiles) {
    mapFiles = data.mapFiles;
    try {
      const atlas = await loadAtlasTiles(mapFiles);
      layers = atlas.layers;
      self.postMessage({ boundary: atlas.boundary, places: atlas.places });
    } catch {
      self.postMessage({ failed: true });
    }
    return;
  }

  if (data.stationId) {
    const { stationId } = data;
    try {
      const station = await loadStationTiles(mapFiles, stationId);
      stations.set(stationId, station);
      self.postMessage({ stationId, bounds: station.bounds, labels: station.labels });
    } catch {
      self.postMessage({ stationId, failed: true });
    }
    return;
  }

  const { id, tile } = data;
  const pixels = tile.size * tile.pixelRatio;
  const canvas = new OffscreenCanvas(pixels, pixels);
  const context = canvas.getContext('2d');
  if (tile.detail) paintStationTile(context, stations, tile);
  else paintAtlasTile(context, layers, tile);
  const image = canvas.transferToImageBitmap();
  self.postMessage({ id, image }, [image]);
};
