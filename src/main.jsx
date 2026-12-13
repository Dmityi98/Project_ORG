import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './style.css';
import AtlasMap from './AtlasMap';
import RegionGuide from './RegionGuide';
import StoryEdition from './StoryEdition';
import { readLegacyStamps, useStoryProgress } from './storyProgress';
import { stations } from './stations';

function readRoute() {
  const [view, id, page] = window.location.hash.slice(1).split('/');
  if (view === 'story') {
    const station = stations.find((entry) => entry.id === id);
    if (station) {
      const index = Number(page) - 1;
      const chapter = Number.isInteger(index) && index >= 0 && index < station.story.chapters.length ? index : undefined;
      return { view, station, chapter };
    }
  }
  if (view === 'guide') return { view };
  return { view: 'map' };
}

const navigation = [
  ['map', 'map', 'Карта региона'],
  ['guide', 'info', 'Путеводитель'],
];
const format = (number) => String(number).padStart(2, '0');

function Icon({ name, size = 20 }) {
  const paths = {
    compass: 'M12 1v4m0 14v4M1 12h4m14 0h4M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm3.5 3.5-2 5-5 2 2-5 5-2Z',
    map: 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-8v.1',
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

function App() {
  const [{ view, station, chapter }, setRoute] = useState(readRoute);
  const reading = view === 'story';
  const [atlasVisited, setAtlasVisited] = useState(!reading);
  const [legacyStamps] = useState(readLegacyStamps);
  const [progress, setProgress] = useStoryProgress();
  const panel = useRef(null);
  const atlasTrigger = useRef(null);

  useEffect(() => {
    function navigate() { setRoute(readRoute()); }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    if (!reading) setAtlasVisited(true);
    if (view === 'guide') {
      panel.current?.scrollTo(0, 0);
      panel.current?.focus();
    } else if (view === 'map') {
      window.scrollTo(0, 0);
      atlasTrigger.current?.focus({ preventScroll: true });
    }
  }, [reading, view]);

  useEffect(() => {
    const title = station?.story.title ?? (view === 'guide' ? 'Путеводитель' : null);
    document.title = title ? `${title} — Экспедиция 52` : 'Экспедиция 52 — Нижегородская область';
  }, [station, view]);

  const open = useCallback((station) => {
    atlasTrigger.current = document.activeElement;
    window.location.hash = `story/${station.id}`;
  }, []);

  const recordProgress = useCallback((id, count) => {
    setProgress((current) => count > (current[id] || 0) ? { ...current, [id]: count } : current);
  }, [setProgress]);

  const completed = useMemo(() => stations.filter(({ id, story, legacyMission }) =>
    progress[id] === story.chapters.length || legacyStamps.includes(legacyMission)
  ).map(({ id }) => id), [progress, legacyStamps]);

  return <>
    {(!reading || atlasVisited) && <main className="layout" hidden={reading}>
      <aside className="sidebar">
        <button className="brand" onClick={() => { window.location.hash = 'map'; }}>
          <Icon name="compass" size={36} />
          <span><b>ЭКСПЕДИЦИЯ / 52</b><small>ПОЛЕВОЙ АТЛАС</small></span>
        </button>

        <nav aria-label="Разделы экспедиции">
          {navigation.map(([key, icon, label]) => (
            <button key={key} className={view === key ? 'selected' : ''} aria-current={view === key ? 'page' : undefined} onClick={(event) => {
              atlasTrigger.current = event.currentTarget;
              window.location.hash = key;
            }}>
              <Icon name={icon} />
              <span>{label}</span>
              <span className="nav-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </nav>

        <div className="legend">
          <h2>УСЛОВНЫЕ ОБОЗНАЧЕНИЯ</h2>
          <div><span className="legend-boundary" aria-hidden="true" />Граница области</div>
          <div><span className="legend-water" aria-hidden="true" />Реки и водоёмы</div>
          <div><span className="legend-road" aria-hidden="true" />Главные дороги</div>
          <div><span className="legend-circle" aria-hidden="true">01</span>Станция с рассказом</div>
          <div><span className="legend-circle legend-complete" aria-hidden="true">✓</span>Станция пройдена</div>
        </div>

        <div className="side-bottom">
          <div className="progress">
            <label htmlFor="expedition-progress">ОТМЕТКИ ЭКСПЕДИЦИИ <b>{format(completed.length)} / {format(stations.length)}</b></label>
            <progress id="expedition-progress" value={completed.length} max={stations.length} />
          </div>
          <p className="sidebar-message">ТЕРРИТОРИЯ<br />ОТКРЫТИЙ.</p>
          <p className="side-caption">ИНТЕРАКТИВНЫЕ ИСТОРИИ<br />НИЖЕГОРОДСКОЙ ОБЛАСТИ</p>
        </div>
      </aside>

      <section className="stage" aria-label="Карта экспедиции">
        <header className="map-header">
          <h1>Нижегородская область</h1>
        </header>

        <AtlasMap stations={stations} completed={completed} onOpen={open}>
          {view === 'guide' && (
            <article tabIndex={-1} ref={panel} className="panel" aria-labelledby="panel-title"
              onKeyDown={(event) => { if (event.key === 'Escape') window.location.hash = 'map'; }}>
              <button className="close" onClick={() => { window.location.hash = 'map'; }} aria-label="Закрыть">×</button>
              <RegionGuide />
            </article>
          )}
        </AtlasMap>
      </section>
    </main>}
    {reading && <StoryEdition station={station} chapter={chapter} saved={progress[station.id] || 0} onProgress={recordProgress} />}
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
