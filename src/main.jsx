import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './style.css';
import AtlasMap from './AtlasMap';
import CityQuest, { loadQuestProgress } from './CityQuest';
import RegionGuide from './RegionGuide';
import { missions, stations } from './stations';

function isComplete(station, done, cityProgress) {
  return station.quest
    ? cityProgress[station.id] === station.quest.tasks.length
    : done.includes(station.mission);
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
    arrow: 'M5 19 19 5M8 5h11v11',
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

function App() {
  const [view, setView] = useState('map');
  const [active, setActive] = useState(stations[0]);
  const [answer, setAnswer] = useState(null);
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('exp52') || '[]');
      return Array.isArray(stored) ? [...new Set(stored.filter((value) => Number.isInteger(value) && value >= 0))] : [];
    } catch {
      return [];
    }
  });
  const [cityProgress, setCityProgress] = useState(loadQuestProgress);
  const panel = useRef(null);
  const panelTrigger = useRef(null);
  const startButton = useRef(null);
  const mapButton = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('exp52', JSON.stringify(done));
    } catch {
      // Progress still works for the current visit when storage is disabled.
    }
  }, [done]);

  useEffect(() => {
    try {
      localStorage.setItem('exp52-city-quests', JSON.stringify(cityProgress));
    } catch {
      // Progress remains available for the current visit.
    }
  }, [cityProgress]);

  useEffect(() => {
    if (view !== 'map') {
      panel.current?.scrollTo(0, 0);
      panel.current?.focus();
    }
  }, [view, active]);

  const open = useCallback((station) => {
    if (!panel.current) panelTrigger.current = document.activeElement;
    setActive(station);
    setAnswer(null);
    setStarted(true);
    setView('mission');
  }, []);

  function closePanel() {
    setView('map');
    requestAnimationFrame(() => {
      const trigger = panelTrigger.current;
      (trigger?.isConnected ? trigger : startButton.current ?? mapButton.current)?.focus({ preventScroll: true });
    });
  }

  const completed = useMemo(() => stations.filter((station) => isComplete(station, done, cityProgress)).map(({ id }) => id), [done, cityProgress]);
  const next = stations.find((station) => !completed.includes(station.id));
  const completedCount = completed.length;
  const mission = missions[active.mission];
  const questView = view === 'mission' && active.quest;
  const nextStation = stations[active.number];

  return (
    <main className="layout">
      <aside className="sidebar">
        <button className="brand" onClick={() => setView('map')}>
          <Icon name="compass" size={36} />
          <span><b>ЭКСПЕДИЦИЯ / 52</b><small>ПОЛЕВОЙ АТЛАС</small></span>
        </button>

        <nav aria-label="Разделы экспедиции">
          {navigation.map(([key, icon, label]) => (
            <button key={key} ref={key === 'map' ? mapButton : undefined} className={view === key ? 'selected' : ''} aria-current={view === key ? 'page' : undefined} onClick={(event) => {
              if (key === 'guide') panelTrigger.current = event.currentTarget;
              setView(key);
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
          <div><span className="legend-circle" aria-hidden="true">01</span>Станция квеста</div>
          <div><span className="legend-circle legend-complete" aria-hidden="true">✓</span>Станция пройдена</div>
        </div>

        <div className="side-bottom">
          <div className="progress">
            <label htmlFor="expedition-progress">ПРОГРЕСС КВЕСТА <b>{format(completedCount)} / {format(stations.length)}</b></label>
            <progress id="expedition-progress" value={completedCount} max={stations.length} />
          </div>
          {next && <button className="cta start-quest" ref={startButton} onClick={() => open(next)}>
            {started || completedCount ? 'Продолжить экспедицию' : 'Начать экспедицию'}
            <Icon name="arrow" size={16} />
          </button>}
          <p className="sidebar-message">ТЕРРИТОРИЯ<br />ОТКРЫТИЙ.</p>
          <p className="side-caption">ОБРАЗОВАТЕЛЬНЫЙ КВЕСТ<br />ПО НИЖЕГОРОДСКОЙ ОБЛАСТИ</p>
        </div>
      </aside>

      <section className="stage" aria-label="Карта экспедиции">
        <header className="map-header">
          <h1>Нижегородская область</h1>
        </header>

        <AtlasMap stations={stations} completed={completed} onOpen={open}>
          {view !== 'map' && (
            <article tabIndex={-1} ref={panel} className={questView ? 'panel city-panel' : 'panel'} aria-labelledby="panel-title" onKeyDown={(event) => event.key === 'Escape' && closePanel()}>
              <button className="close" onClick={closePanel} aria-label="Закрыть">×</button>
              {questView && <CityQuest key={active.id} quest={active.quest} number={format(active.number)}
                completed={cityProgress[active.id] || 0}
                onProgress={(completed) => setCityProgress((current) => ({ ...current, [active.id]: Math.max(current[active.id] || 0, completed) }))}
                onMap={closePanel} />}
              {view === 'mission' && mission && <>
                <small>СТАНЦИЯ {format(active.number)} / {format(stations.length)} · {mission.theme}</small>
                <h2 id="panel-title">{mission.title}</h2>
                <p className="place">⌖ {active.city}</p>
                <p>{mission.description}</p>
                <h3>{mission.question}</h3>
                {mission.options.map((option, index) => (
                  <button key={option} className={'option ' + (answer === index ? index === mission.answer ? 'correct' : 'wrong' : '')} onClick={() => {
                    setAnswer(index);
                    if (index === mission.answer) setDone((current) => current.includes(active.mission) ? current : [...current, active.mission]);
                  }}>{option}</button>
                ))}
                {answer !== null && <p role="status">{answer === mission.answer ? 'Верно! Печать получена.' : 'Попробуй ещё раз.'}</p>}
                {answer === mission.answer && <button className="cta" onClick={() => nextStation ? open(nextStation) : closePanel()}>Далее ↗</button>}
              </>}
              {view === 'guide' && <RegionGuide />}
            </article>
          )}
        </AtlasMap>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
