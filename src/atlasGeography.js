import L from 'leaflet';
import { overlaps } from './atlasMarkers';
import { atlasBounds } from './atlasTileData';
import createAtlasTiles from './atlasTiles';

const mapFiles = import.meta.env.BASE_URL + 'maps/';
const detailPlaceZoom = { water: 7, street: 13 };
const localZoom = 12.5;
const detailPreloadZoom = 11;

function placeLabel(place, offset) {
  const name = document.createElement('span');
  name.textContent = place.name;
  return L.tooltip({
    direction: 'center',
    className: 'atlas-place atlas-place-' + place.class,
    permanent: true,
    offset,
  }).setLatLng(place.coordinates).setContent(name);
}

function drawBoundary(map, boundary) {
  const namespace = 'http://www.w3.org/2000/svg';
  const overlay = document.createElementNS(namespace, 'svg');
  // Keep the shade anchored to the map, including the area revealed during a drag.
  const extent = L.latLngBounds(atlasBounds).pad(1);
  const topLeft = map.project(extent.getNorthWest(), 0);
  const bottomRight = map.project(extent.getSouthEast(), 0);
  const { x: width, y: height } = bottomRight.subtract(topLeft);
  overlay.setAttribute('viewBox', `${topLeft.x} ${topLeft.y} ${width} ${height}`);
  overlay.setAttribute('preserveAspectRatio', 'none');
  overlay.setAttribute('aria-hidden', 'true');

  const { type, coordinates } = boundary.geometry;
  const polygons = type === 'Polygon' ? [coordinates] : coordinates;
  const outline = polygons.flat().map((ring) => {
    const points = ring.map(([lng, lat]) => {
      const { x, y } = map.project([lat, lng], 0);
      return `${x.toFixed(7)} ${y.toFixed(7)}`;
    });
    return `M${points.join('L')}Z`;
  }).join('');

  const shade = document.createElementNS(namespace, 'path');
  shade.setAttribute('class', 'atlas-outside');
  shade.setAttribute('fill-rule', 'evenodd');
  const rectangle = `M${topLeft.x} ${topLeft.y}H${bottomRight.x}V${bottomRight.y}H${topLeft.x}Z`;
  shade.setAttribute('d', rectangle + outline);
  overlay.appendChild(shade);

  for (const [className, weight] of [['atlas-boundary-halo', 4.5], ['atlas-boundary', 2]]) {
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('class', className);
    path.setAttribute('d', outline);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-width', weight);
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    overlay.appendChild(path);
  }
  L.svgOverlay(overlay, extent, { pane: 'atlasOutside', interactive: false }).addTo(map);
}

export default function createAtlasGeography(map, stations, signal, redraw) {
  const placeNames = L.layerGroup().addTo(map);
  const localAreas = stations.map(({ id, coordinates: [lat, lng] }) => ({
    id,
    bounds: L.latLngBounds([lat - 0.05, lng - 0.075], [lat + 0.05, lng + 0.075]),
  }));
  const stationNames = new Set(stations.map(({ city }) => city));
  let regionalPlaces = [];

  const requestStation = createAtlasTiles(map, mapFiles, signal, (boundary, places) => {
    drawBoundary(map, boundary);
    regionalPlaces = places.filter((place) => !stationNames.has(place.name));
    redraw();
  }, (id, bounds, labels) => {
    if (!bounds) return;
    const area = localAreas.find((station) => station.id === id);
    area.bounds = L.latLngBounds(bounds);
    area.labels = labels;
    redraw();
  });

  return function updateGeography(occupied, satellite) {
    if (satellite) {
      placeNames.clearLayers();
      return;
    }

    const zoom = map.getZoom();
    const mapBounds = map.getBounds();
    const detailedPlaces = [];
    if (zoom >= detailPreloadZoom) {
      const preloadBounds = mapBounds.pad(0.35);
      for (const area of localAreas) {
        if (preloadBounds.intersects(area.bounds)) requestStation(area.id);
        if (zoom >= localZoom && area.labels && mapBounds.intersects(area.bounds)) detailedPlaces.push(...area.labels);
      }
    }

    const size = map.getSize();
    const available = [...occupied];
    const shown = new Set();
    const visibleLabels = new Set();
    for (const place of [...regionalPlaces, ...detailedPlaces]) {
      if (zoom < (place.minZoom ?? detailPlaceZoom[place.class]) || shown.has(place.name)) continue;
      if (place.class === 'region' && (zoom >= 8.2 || size.x < 480)) continue;
      const offset = place.offset ?? (place.class === 'water' ? [0, -8] : [0, 0]);
      const point = map.latLngToContainerPoint(place.coordinates).add(offset);
      const width = Math.min(115, place.name.length * (size.x < 580 ? 5.4 : 6.2) + 8);
      const halfHeight = place.name.length >= 17 ? 15 : 9;
      const rect = { left: point.x - width / 2, right: point.x + width / 2, top: point.y - halfHeight, bottom: point.y + halfHeight };
      if (rect.left < 10 || rect.right > size.x - 10 || rect.top < 10 || rect.bottom > size.y - 10) continue;
      if (available.some((area) => overlaps(rect, area))) continue;
      place.tooltip ??= placeLabel(place, offset);
      visibleLabels.add(place.tooltip);
      available.push(rect);
      shown.add(place.name);
    }
    placeNames.eachLayer((label) => {
      if (!visibleLabels.has(label)) placeNames.removeLayer(label);
    });
    for (const label of visibleLabels) {
      if (!placeNames.hasLayer(label)) placeNames.addLayer(label);
    }
  };
}
