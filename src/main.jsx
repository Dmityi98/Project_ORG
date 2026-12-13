import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './style.css';
import AtlasMap from './AtlasMap';
import CityQuest, { loadQuestProgress } from './CityQuest';
import { cityQuests } from './cityQuests';

const missions = [['География','На слиянии великих рек','Нижний Новгород',56.3269,44.0059,'Нижний Новгород расположен у слияния двух крупных рек.','Какие реки здесь соединяются?',['Волга и Ока','Дон и Волга','Кама и Ока'],0],['Ресурсы','Природный капитал','Керженский заповедник',56.5,44.8,'Заповедник охраняет лесные и болотные экосистемы.','Что является основной задачей заповедника?',['Добыча сырья','Охрана природы','Строительство'],1],['История','Сквозь восемь столетий','Нижний Новгород',56.328,44.002,'Нижний Новгород основан в 1221 году.','В каком году основан город?',['1612','1817','1221'],2],['Экономика','Индустриальный код','Выкса',55.32,42.17,'Выкса известна металлургическим производством.','Какая отрасль характерна для Выксы?',['Металлургия','Рыболовство','Виноделие'],0],['Население','Люди большой земли','Арзамас',55.39,43.84,'Население региона живёт в городах и сельских поселениях.','Какой источник подходит для анализа населения?',['Прогноз погоды','Росстат','Киноафиша'],1],['Культура','Земля мастеров','Семёнов',56.79,44.49,'Семёнов — известный центр хохломской росписи.','Какой промысел связан с Семёновом?',['Гжель','Хохлома','Дымковская игрушка'],1],['Религия','Духовные маршруты','Дивеево',55.04,43.24,'Дивеево известно православным монастырём.','Какой памятник находится в Дивееве?',['Монастырь','Кремль','Маяк'],0],['Личности','Люди, меняющие будущее','Чкаловск',56.77,43.24,'Валерий Чкалов — выдающийся советский лётчик.','С какой сферой связан Чкалов?',['Музыка','Авиация','Медицина'],1]];

const route = [
  { id: 'nizhny', city: 'Нижний Новгород', mission: 0 },
  { id: 'dzerzhinsk', city: 'Дзержинск', coordinates: [56.2442, 43.4554] },
  { id: 'kerzhensky', city: 'Керженский заповедник', mission: 1, coordinates: [56.503375, 44.803895] },
  { id: 'pavlovo', city: 'Павлово', coordinates: [55.9686, 43.0912] },
  { id: 'gorodets', city: 'Городец', coordinates: [56.6549, 43.4727], planned: true },
  { id: 'chkalovsk', city: 'Чкаловск', mission: 7 },
].map((station, index) => ({
  ...station,
  number: index + 1,
  coordinates: station.coordinates || missions[station.mission].slice(3, 5),
  quest: cityQuests[station.id],
}));

function isComplete(station, done, cityProgress) {
  return station.quest
    ? cityProgress[station.id] === station.quest.tasks.length
    : done.includes(station.mission);
}

const navigation = [
  ['map', 'map', 'Карта региона'],
  ['about', 'info', 'О проекте'],
];
const format = (number) => String(number).padStart(2, '0');

function Icon({ name, size = 20 }) {
  const paths = {
    compass: 'M12 1v4m0 14v4M1 12h4m14 0h4M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm3.5 3.5-2 5-5 2 2-5 5-2Z',
    map: 'm3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
    flag: 'M5 22V3m0 2c4-6 9 4 14-1l-2 5 2 4C14 18 9 8 5 14',
    passport: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 15h13M13 6l3 3-3 3-3-3 3-3Z',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-8v.1',
    layers: 'm2 8 10-5 10 5-10 5L2 8Zm0 5 10 5 10-5m-20 5 10 5 10-5',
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
  const [active, setActive] = useState(route[0]);
  const [answer, setAnswer] = useState(null);
  const [started, setStarted] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [done, setDone] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('exp52') || '[]');
      return Array.isArray(stored) ? [...new Set(stored.filter((value) => Number.isInteger(value) && value >= 0 && value < missions.length))] : [];
    } catch {
      return [];
    }
  });
  const [cityProgress, setCityProgress] = useState(loadQuestProgress);
  const panel = useRef(null);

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
    setActive(station);
    setAnswer(null);
    setStarted(true);
    setView('mission');
  }, []);

  function closePanel() {
    setView('map');
  }

  const completed = useMemo(() => route.filter((station) => isComplete(station, done, cityProgress)).map(({ id }) => id), [done, cityProgress]);
  const next = route.find((station) => !station.planned && !completed.includes(station.id));
  const routeDone = completed.length;
  const mission = missions[active.mission];
  const questView = view === 'mission' && active.quest;
  const nextStation = active.number ? route.slice(active.number).find((station) => !station.planned) : null;

  return (
    <main className="layout">
      <aside className="sidebar">
        <button className="brand" onClick={closePanel}>
          <Icon name="compass" size={36} />
          <span><b>ЭКСПЕДИЦИЯ / 52</b><small>ПОЛЕВОЙ АТЛАС</small></span>
        </button>

        <nav aria-label="Разделы экспедиции">
          {navigation.map(([key, icon, label]) => (
            <button key={key} className={view === key ? 'selected' : ''} aria-current={view === key ? 'page' : undefined} onClick={() => setView(key)}>
              <Icon name={icon} />
              <span>{label}</span>
              <span className="nav-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </nav>

        <div className="legend">
          <h2>УСЛОВНЫЕ ОБОЗНАЧЕНИЯ</h2>
          <div><span className="legend-boundary" />Граница области</div>
          <div><span className="legend-circle" />Станция исследования</div>
          <div><span className="legend-circle legend-complete">✓</span>Пройденная станция</div>
        </div>

        <div className="side-bottom">
          <div className="progress">
            <label htmlFor="expedition-progress">ПРОГРЕСС МАРШРУТА <b>{format(routeDone)} / {format(route.length)}</b></label>
            <progress id="expedition-progress" value={routeDone} max={route.length} />
          </div>
          <p className="sidebar-message">ТЕРРИТОРИЯ<br />ОТКРЫТИЙ.</p>
          <p className="side-caption">ОБРАЗОВАТЕЛЬНЫЙ КВЕСТ<br />ПО НИЖЕГОРОДСКОЙ ОБЛАСТИ</p>
        </div>
      </aside>

      <section className="stage" aria-label="Карта экспедиции">
        <header className="map-header">
          <span className="coordinates"><Icon name="compass" size={13} /> 56°19′ N / 44°00′ E</span>
          <span className="region">НИЖЕГОРОДСКАЯ ОБЛАСТЬ</span>
          <span className="sheet">ЛИСТ 01 / 01</span>
        </header>

        <div className={satellite ? 'map-frame map-satellite' : 'map-frame'}>
          <AtlasMap route={route} completed={completed} onOpen={open} satellite={satellite} />
          <div className="north" aria-label="Север"><span>С</span><i /></div>
          {view === 'map' && !satellite && (
            <div className="hero">
              <p className="eyebrow"><span /> ИССЛЕДОВАТЕЛЬСКИЙ МАРШРУТ</p>
              <h1>РАСКРОЙ КОД<br />РЕГИОНА</h1>
              <p className="hero-description">Шесть станций в Нижегородской области.</p>
              {next && <button className="cta" onClick={() => open(next)}>
                {started || routeDone ? 'Продолжить экспедицию' : 'Начать экспедицию'}
                <Icon name="arrow" size={17} />
              </button>}
            </div>
          )}

          {view !== 'map' && (
            <article tabIndex={-1} ref={panel} className={questView ? "panel city-panel" : "panel"} aria-labelledby="panel-title" onKeyDown={(event) => event.key === 'Escape' && closePanel()}>
              <button className="close" onClick={closePanel} aria-label="Закрыть">×</button>
              {questView && <CityQuest key={active.id} quest={active.quest} number={format(active.number)}
                completed={cityProgress[active.id] || 0}
                onProgress={(completed) => setCityProgress((current) => ({ ...current, [active.id]: Math.max(current[active.id] || 0, completed) }))}
                onMap={closePanel} />}
              {view === 'mission' && active.planned && <>
                <small>СТАНЦИЯ {format(active.number)} / {format(route.length)}</small>
                <h2 id="panel-title">{active.city}</h2>
                <p>К северо-западу от Городца, выше плотины Нижегородской ГЭС, Волга расширяется в Горьковское водохранилище.</p>
                <p>Квест этой станции готовится.</p>
                <button className="cta" onClick={closePanel}>К карте ↗</button>
              </>}
              {view === 'mission' && mission && <>
                <small>{active.number ? `СТАНЦИЯ ${format(active.number)} / ${format(route.length)}` : 'ДОПОЛНИТЕЛЬНОЕ ЗАДАНИЕ'} · {mission[0]}</small>
                <h2 id="panel-title">{mission[1]}</h2>
                <p className="place">⌖ {mission[2]}</p>
                <p>{mission[5]}</p>
                <h3>{mission[6]}</h3>
                {mission[7].map((option, index) => (
                  <button key={option} className={'option ' + (answer === index ? index === mission[8] ? 'correct' : 'wrong' : '')} onClick={() => {
                    setAnswer(index);
                    if (index === mission[8]) setDone((current) => current.includes(active.mission) ? current : [...current, active.mission]);
                  }}>{option}</button>
                ))}
                {answer !== null && <p role="status">{answer === mission[8] ? 'Верно! Печать получена.' : 'Попробуй ещё раз.'}</p>}
                {answer === mission[8] && <button className="cta" onClick={() => nextStation ? open(nextStation) : closePanel()}>Далее ↗</button>}
              </>}
              {view === 'about' && <>
                <h2 id="panel-title">Об экспедиции</h2>
                <p>Образовательный путеводитель по Нижегородской области. Посети шесть станций и собери печати исследователя.</p>
                <p>Материалы для дальнейшего исследования:</p>
                <a href="https://52.rosstat.gov.ru/" target="_blank" rel="noreferrer">Нижегородстат ↗</a><br />
                <a href="https://nobl.ru/" target="_blank" rel="noreferrer">Правительство области ↗</a>
              </>}
            </article>
          )}
        </div>

        <footer className="map-footer">
          <span className="map-caption">{satellite ? 'СПУТНИКОВАЯ КАРТА' : 'КАРТА РЕГИОНА'}</span>
          <span className="station-count">{route.length} СТАНЦИЙ</span>
          <button className="layer-switch" aria-pressed={satellite} onClick={() => setSatellite(!satellite)}>
            <Icon name="layers" size={13} /> {satellite ? 'Вернуться к карте' : 'Открыть спутник'}
          </button>
          <div className="map-credits">
            <div className="map-credits-links">
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
              {satellite
                ? <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noreferrer">© Esri и поставщики</a>
                : <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>}
            </div>
            <details className="map-credits-details">
              <summary>Источники карты</summary>
              <ul>
                <li>Картографическая основа — <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>.</li>
                <li>Данные водоёмов — <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>.</li>
                <li>Отображение карты — <a href="https://leafletjs.com/" target="_blank" rel="noreferrer">Leaflet</a>.</li>
              </ul>
            </details>
          </div>
        </footer>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
