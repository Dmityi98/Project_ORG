import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { createAtlasMarker, placeAtlasMarkers } from './atlasMarkers';
import createAtlasGeography from './atlasGeography';
import { atlasBounds } from './atlasTileData';
import './atlasMap.css';

const regionBounds = [[54.462103, 41.776477], [58.091176, 47.771788]];
const minimumZoom = 5.7;

export default function AtlasMap({ stations, completed, onOpen, children }) {
  const element = useRef(null);
  const toolbar = useRef(null);
  const credits = useRef(null);
  const controls = useRef(null);
  const [satellite, setSatellite] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [fullRegion, setFullRegion] = useState(false);

  useEffect(() => {
    const frame = element.current;
    const map = L.map(frame, {
      zoomControl: false, attributionControl: false, zoomSnap: 0.1, scrollWheelZoom: false,
      zoomAnimation: false, fadeAnimation: false,
      minZoom: minimumZoom, maxZoom: 18, maxBounds: atlasBounds, maxBoundsViscosity: 1, trackResize: false,
    });
    const abort = new AbortController();
    for (const [pane, zIndex] of Object.entries({ atlasBackdrop: 210, atlasNearby: 215, atlasGeography: 225, atlasCloseup: 260, atlasImagery: 350, atlasOutside: 370, atlasBoundary: 390 })) {
      const style = map.createPane(pane).style;
      style.zIndex = zIndex;
      style.pointerEvents = 'none';
    }
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
    L.control.zoom({
      position: 'topright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить',
    }).addTo(map);

    const imagery = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { pane: 'atlasImagery', maxNativeZoom: 18, updateWhenIdle: false, updateInterval: 70, keepBuffer: 3 },
    );
    const markers = stations.map((station) => createAtlasMarker(map, station, onOpen));
    const stationBounds = L.latLngBounds(stations.map(({ coordinates }) => coordinates)).pad(0.12);
    let showingSatellite = false;
    let view;
    let requestedView;
    let redrawFrame;
    const updateGeography = createAtlasGeography(map, stations, abort.signal, requestRedraw);

    imagery.on('tileload', () => {
      if (showingSatellite) return;
      showingSatellite = true;
      setTileError(false);
      requestRedraw();
    });
    imagery.on('load', () => {
      const available = Array.from(imagery.getContainer()?.querySelectorAll('img') ?? []).some((tile) => tile.naturalWidth > 0);
      setTileError(!available);
      if (showingSatellite !== available) {
        showingSatellite = available;
        requestRedraw();
      }
    });

    function atFittedView() {
      return view && map.getZoom() === view.zoom && map.getCenter().equals(view.center);
    }

    function requestRedraw() {
      if (redrawFrame !== undefined) return;
      redrawFrame = requestAnimationFrame(() => {
        redrawFrame = undefined;
        redraw();
      });
    }

    function redraw() {
      const frameRect = frame.getBoundingClientRect();
      const obstacles = [toolbar.current, credits.current, frame.querySelector('.leaflet-control-scale'), frame.querySelector('.leaflet-control-zoom')]
        .filter(Boolean).map((control) => {
          const rect = control.getBoundingClientRect();
          return {
            left: rect.left - frameRect.left - 6, right: rect.right - frameRect.left + 6,
            top: rect.top - frameRect.top - 6, bottom: rect.bottom - frameRect.top + 6,
          };
        });
      const north = { left: frame.clientWidth - 54, right: frame.clientWidth, top: 0, bottom: 56 };
      updateGeography(placeAtlasMarkers(map, markers, [...obstacles, north]), showingSatellite);
      setFullRegion(Boolean(view?.mode === 'region' && atFittedView()));
    }

    function fitMap() {
      const compact = frame.clientWidth < 500;
      const mode = requestedView ?? (compact ? 'stations' : 'region');
      const paddingTopLeft = L.point(compact ? [14, 58] : [38, 52]);
      const paddingBottomRight = L.point(compact ? [14, 28] : [38, 36]);
      map.invalidateSize({ pan: false });
      map.setMinZoom(minimumZoom);
      map.setMinZoom(Math.min(
        map.getBoundsZoom(atlasBounds, true),
        map.getBoundsZoom(regionBounds, false, paddingTopLeft.add(paddingBottomRight)),
      ));
      map.fitBounds(mode === 'region' ? regionBounds : stationBounds, {
        paddingTopLeft,
        paddingBottomRight,
        maxZoom: 9.2,
        animate: false,
      });
      view = { mode, center: map.getCenter(), zoom: map.getZoom() };
      requestRedraw();
    }

    controls.current = {
      setCompleted(ids) {
        for (const entry of markers) {
          const finished = ids.includes(entry.station.id);
          entry.badge.classList.toggle('is-complete', finished);
          entry.badge.textContent = finished ? '✓' : entry.number;
          const description = entry.station.story ? 'Станция с рассказом' : 'Станция с заданием';
          entry.marker.getElement()?.setAttribute('aria-description', finished ? 'Станция пройдена' : description);
        }
      },
      setSatellite(enabled) {
        setTileError(false);
        if (enabled) imagery.addTo(map);
        else {
          imagery.remove();
          showingSatellite = false;
        }
        requestRedraw();
      },
      toggleOverview() {
        requestedView = view?.mode === 'region' && atFittedView() ? 'stations' : 'region';
        fitMap();
      },
    };

    fitMap();
    map.on('moveend', requestRedraw);
    const resize = new ResizeObserver(() => {
      if (!frame.clientWidth || !frame.clientHeight) return;
      if (!view || atFittedView()) fitMap();
      else map.invalidateSize();
    });
    resize.observe(frame);

    return () => {
      abort.abort();
      if (redrawFrame !== undefined) cancelAnimationFrame(redrawFrame);
      resize.disconnect();
      map.remove();
      controls.current = null;
    };
  }, [stations, onOpen]);

  useEffect(() => {
    controls.current?.setCompleted(completed);
  }, [completed, stations, onOpen]);

  useEffect(() => {
    controls.current?.setSatellite(satellite);
  }, [satellite, stations, onOpen]);

  return (
    <div className={satellite && !tileError ? 'map-frame map-satellite' : 'map-frame'}>
      <div ref={element} className="leaflet-map" role="region" aria-label="Интерактивная карта Нижегородской области" />
      <div className="map-tools" ref={toolbar} role="group" aria-label="Режим карты">
        <button type="button" className="map-tool" aria-pressed={satellite} onClick={() => setSatellite((enabled) => !enabled)}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="m2 8 10-5 10 5-10 5L2 8Zm0 5 10 5 10-5m-20 5 10 5 10-5" />
          </svg>
          {satellite ? 'Вернуться к карте' : 'Открыть спутник'}
        </button>
        <button type="button" className="map-tool" onClick={() => controls.current?.toggleOverview()}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" />
            <circle cx="12" cy="12" r="2" />
          </svg>
          {fullRegion ? 'К станциям' : 'Вся область'}
        </button>
      </div>
      <div className="north" role="img" aria-label="Север"><span>С</span><i /></div>
      {satellite && tileError && <p className="tile-notice" role="status">Спутниковые снимки временно недоступны.</p>}
      <div className="map-attribution" ref={credits} role="group" aria-label="Источники карты">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>
        {satellite && <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noreferrer">© Esri и поставщики</a>}
      </div>
      {children}
    </div>
  );
}
