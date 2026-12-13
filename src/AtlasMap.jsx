import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

const referenceBounds = [[55.453, 41.079], [57.039, 46.094]];
const compactBounds = [[55.85, 42.88], [57.04, 45.02]];
const reservoirPosition = [56.90, 43.00];

function labelDirection(station, narrow) {
  return ['dzerzhinsk', 'chkalovsk'].includes(station.id) || (narrow && station.id === 'kerzhensky') ? 'left' : 'right';
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function fitStations(map) {
  map.fitBounds(map.getSize().x < 580 ? compactBounds : referenceBounds, { padding: [8, 8], animate: false });
}

function stationIcon(station, complete) {
  const number = String(station.number).padStart(2, '0');
  return L.divIcon({
    className: 'atlas-pin',
    html: `<span aria-hidden="true" class="atlas-pin-dot${complete ? ' is-complete' : ''}${station.planned ? ' is-planned' : ''}">${complete ? '✓' : number}</span>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
    tooltipAnchor: [0, 0],
  });
}

function placeLabel(place) {
  const text = document.createElement('span');
  text.textContent = place.name;
  return L.tooltip({
    direction: 'center',
    className: 'atlas-place atlas-place-' + place.class,
    permanent: true,
  }).setLatLng(place.coordinates).setContent(text);
}

export default function AtlasMap({ route, completed, onOpen, satellite }) {
  const element = useRef(null);
  const map = useRef(null);
  const layers = useRef(null);
  const markers = useRef([]);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    const instance = L.map(element.current, {
      zoomControl: false, attributionControl: false, zoomSnap: 0.1, scrollWheelZoom: false,
      minZoom: 0, maxZoom: 18, worldCopyJump: true,
    });
    map.current = instance;
    const abort = new AbortController();
    const worldPane = instance.createPane('worldLand');
    worldPane.style.zIndex = '190';
    const basePane = instance.createPane('regionalDetails');
    basePane.style.zIndex = '310';
    const boundaryPane = instance.createPane('regionBoundary');
    boundaryPane.style.zIndex = '390';

    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(instance);
    L.control.zoom({
      position: 'topright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить',
    }).addTo(instance);
    const imagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { maxNativeZoom: 18 },
    );
    imagery.on('load', () => setTileError(!Array.from(imagery.getContainer()?.querySelectorAll('img') ?? [])
      .some((tile) => tile.naturalWidth > 0)));
    const details = L.layerGroup().addTo(instance);
    const placeNames = L.layerGroup().addTo(details);
    layers.current = { imagery, details, placeNames };

    const stations = L.layerGroup();
    markers.current = route.map((station) => {
      const marker = L.marker(station.coordinates, {
        icon: stationIcon(station, false),
        title: `Станция ${String(station.number).padStart(2, '0')} — ${station.city}`,
      }).addTo(stations);

      marker.on('add', () => marker.getElement()?.setAttribute('aria-label', marker.options.title));

      const label = document.createElement('span');
      label.textContent = station.city;
      marker.bindTooltip(label, {
        className: 'atlas-station-label',
        permanent: true,
        direction: labelDirection(station, instance.getSize().x < 580),
        offset: [0, -4],
      }).on('click', () => onOpen(station));
      return marker;
    });

    const reservoirLabel = L.tooltip({
      permanent: true, direction: 'center', className: 'atlas-water-label',
    }).setLatLng(reservoirPosition).setContent('Горьковское<br>водохранилище');
    function updateLayers() {
      const zoom = instance.getZoom();
      for (const [layer, show] of [[stations, zoom >= 7], [reservoirLabel, zoom >= 7], [regionMarker, zoom < 5]]) {
        if (show) instance.addLayer(layer);
        else instance.removeLayer(layer);
      }
    }

    instance.on('zoomend', updateLayers);
    fitStations(instance);
    updateLayers();
    const resized = new ResizeObserver(() => instance.invalidateSize({ pan: false }));
    resized.observe(element.current);

    fetch(`${import.meta.env.BASE_URL}maps/atlas-geometry.json`, { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Не удалось загрузить геометрию атласа');
        return response.json();
      })
      .then((geometry) => {
        if (abort.signal.aborted) return;
        L.geoJSON(geometry.land, {
          pane: 'worldLand', interactive: false, color: '#485763', weight: 0.55,
          fillColor: '#24303b', fillOpacity: 1,
        }).addTo(instance);
        const renderer = L.canvas({ pane: 'regionalDetails', padding: 0.3 });
        const drawDetails = (data, options) => L.geoJSON(data, { renderer, interactive: false, ...options }).addTo(details);
        drawDetails(geometry.boundary, { stroke: false,
          fillColor: '#344554', fillOpacity: 0.44,
        });
        drawDetails(geometry.cover, { stroke: false, fillColor: '#40534f', fillOpacity: 0.19,
        });
        drawDetails(geometry.water, { stroke: false, fillColor: '#081a30', fillOpacity: 1,
        });
        drawDetails(geometry.rivers, {
          style: ({ properties }) => ({ color: '#0b2037', weight: properties.kind === 'river' ? 1.6 : 0.8, opacity: 0.9 }),
        });
        drawDetails(geometry.reservoir, { stroke: false, fillColor: '#081a30', fillOpacity: 1,
        });
        L.geoJSON(geometry.boundary, {
          pane: 'regionBoundary', interactive: false, color: '#e5c992', weight: 2,
          fill: false, className: 'atlas-boundary',
        }).addTo(instance);

        const priority = { lake: 0, city: 1, town: 2, road: 3, village: 4 };
        const nearbyPlaces = geometry.places
          .filter((place) => place.class !== 'road' && !route.some((station) => instance.distance(place.coordinates, station.coordinates) < 5500))
          .sort((a, b) => (priority[a.class] ?? 5) - (priority[b.class] ?? 5))
          .map((place) => ({ ...place, tooltip: placeLabel(place) }));

        function updatePlaceLabels() {
          placeNames.clearLayers();
          if (instance.getZoom() < 7) return;
          const size = instance.getSize();
          const narrow = size.x < 580;
          const occupied = route.map((station, index) => {
            const point = instance.latLngToContainerPoint(station.coordinates);
            const left = labelDirection(station, narrow) === 'left';
            const width = narrow ? Math.min(93, station.city.length * 5 + 13) : station.city.length * 7 + 15;
            markers.current[index].getTooltip().options.direction = left ? 'left' : 'right';
            markers.current[index].getTooltip().update();
            return {
              left: point.x - (left ? width + 15 : 17),
              right: point.x + (left ? 17 : width + 15),
              top: point.y - 19, bottom: point.y + 16,
            };
          });
          const water = instance.latLngToContainerPoint(reservoirPosition);
          occupied.push({ left: water.x - 55, right: water.x + 55, top: water.y - 19, bottom: water.y + 19 });

          for (const place of nearbyPlaces) {
            const point = instance.latLngToContainerPoint(place.coordinates);
            const halfWidth = place.name.length * (narrow ? 2.8 : 3.3) + 6;
            const rect = { left: point.x - halfWidth, right: point.x + halfWidth, top: point.y - 9, bottom: point.y + 9 };
            if (rect.left < 4 || rect.top < 4 || rect.right > size.x - 4 || rect.bottom > size.y - 4) continue;
            if (occupied.some((label) => overlaps(rect, label))) continue;
            placeNames.addLayer(place.tooltip);
            occupied.push(rect);
          }
        }
        instance.on('moveend zoomend resize', updatePlaceLabels);
        updatePlaceLabels();
      })
      .catch(() => {
        // Marker navigation and satellite imagery remain available.
      });

    return () => {
      abort.abort();
      resized.disconnect();
      instance.remove();
      markers.current = [];
      layers.current = null;
      map.current = null;
    };
  }, [route, onOpen]);

  useEffect(() => {
    markers.current.forEach((marker, index) => {
      marker.setIcon(stationIcon(route[index], completed.includes(route[index].id)));
      marker.getElement()?.setAttribute('aria-label', marker.options.title);
    });
  }, [route, completed]);

  useEffect(() => {
    if (!map.current || !layers.current) return;
    const { imagery, details } = layers.current;
    setTileError(false);
    if (satellite) {
      map.current.removeLayer(details);
      map.current.addLayer(imagery);
    } else {
      map.current.removeLayer(imagery);
      map.current.addLayer(details);
    }
  }, [satellite]);

  return <>
    <div ref={element} className="leaflet-map" aria-label="Интерактивная карта Нижегородской области" />
    {satellite && tileError && <p className="tile-notice" role="status">Спутниковые снимки временно недоступны.</p>}
  </>;
}
