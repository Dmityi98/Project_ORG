import React, { useEffect, useRef, useState } from 'react';
import { PhotoCredit, photoPath, QuestPhoto, Source } from './QuestMedia';
import VolgaStory from './VolgaStory';
import './storyEdition.css';

const storyLink = (id, index) => `#story/${id}/${index + 1}`;

function ArtifactScene({ scene, selected, onSelect }) {
  return <figure className="artifact-scene">
    <div className="artifact-image">
      <img src={photoPath(scene.photo)} alt={scene.photo.alt} width={scene.photo.width} height={scene.photo.height} />
      {scene.items.map(({ label, point: [x, y] }, index) => <button key={label} type="button" className="artifact-point"
        style={{ left: `${x}%`, top: `${y}%` }}
        aria-label={label} aria-pressed={selected === index} onClick={() => onSelect(index)}>
        <span aria-hidden="true">{selected === index ? '−' : '+'}</span>
      </button>)}
    </div>
    <figcaption><PhotoCredit photo={scene.photo} /></figcaption>
  </figure>;
}

function StoryScene({ scene }) {
  const [selected, setSelected] = useState(0);
  const item = scene.items?.[selected];
  const annotated = Boolean(scene.items?.[0].point);
  const scenePhoto = item?.photo ?? scene.photo;

  return <section className={`story-scene${annotated ? ' story-scene-annotated' : ''}`} aria-label={scene.title}>
    <div className="story-scene-head">
      <h3>{scene.title}</h3>
      {annotated && <p>Нажмите на отметки на фотографии.</p>}
    </div>
    {annotated ? <ArtifactScene scene={scene} selected={selected} onSelect={setSelected} /> : <>
      {scene.items && <div className={scene.sequence ? 'scene-choices scene-sequence' : 'scene-choices'} role="group" aria-label={scene.title}>
        {scene.items.map(({ label }, index) => (
          <button key={label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{label}</button>
        ))}
      </div>}
      {scenePhoto && <QuestPhoto photo={scenePhoto} className="story-detail-photo" eager />}
    </>}
    {item && <div className="story-detail" aria-live="polite">
      <h4>{item.title ?? item.label}</h4>
      <p>{item.text}</p>
    </div>}
  </section>;
}

function StoryReader({ station, requestedChapter, saved, onProgress }) {
  const { story } = station;
  const total = story.chapters.length;
  const [resume] = useState(saved < total ? saved : 0);
  const index = requestedChapter ?? resume;
  const chapter = story.chapters[index];
  const title = useRef(null);
  const chapterTitle = useRef(null);

  useEffect(() => {
    onProgress(station.id, index);
    if (requestedChapter === undefined) {
      window.scrollTo(0, 0);
      title.current?.focus({ preventScroll: true });
    } else {
      chapterTitle.current?.scrollIntoView({ block: 'start' });
      chapterTitle.current?.focus({ preventScroll: true });
    }
  }, [index, onProgress, requestedChapter, station.id]);

  return <main className="edition-width story-reader">
    <header className="reader-intro">
      <div className="reader-intro-copy">
        <p className="edition-label">{station.city}</p>
        <h1 ref={title} tabIndex={-1}>{story.title}</h1>
        <p>{story.summary}</p>
        {requestedChapter === undefined && <a className="edition-action" href={storyLink(station.id, index)}>
          {resume ? `К главе ${resume + 1}` : 'Начать читать'} <span aria-hidden="true">↓</span>
        </a>}
      </div>
      <QuestPhoto photo={story.photo} className="reader-cover" eager cropped />
    </header>
    <div className="reader-layout">
      <nav className="chapter-list" aria-label="Главы рассказа">
        <h2>Главы рассказа</h2>
        <ol>
          {story.chapters.map(({ title }, chapterIndex) => <li key={title}>
            <a href={storyLink(station.id, chapterIndex)} aria-current={index === chapterIndex ? 'step' : undefined}>
              {title}
            </a>
          </li>)}
        </ol>
      </nav>
      <article className="reader-chapter" aria-labelledby="chapter-title" key={index}>
        <p className="edition-label">Глава {index + 1} из {total}</p>
        <h2 id="chapter-title" ref={chapterTitle} tabIndex={-1}>{chapter.title}</h2>
        <div className="chapter-text">{chapter.text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</div>
        {chapter.scene && <StoryScene scene={chapter.scene} />}
        <footer className="chapter-sources">
          <span>Источники главы</span>
          <ul>{chapter.sources.map((source) => <li key={source.url}><Source source={source} /></li>)}</ul>
        </footer>
        <nav className="chapter-actions" aria-label="Переход между главами">
          <a className="edition-secondary" href={index ? storyLink(station.id, index - 1) : '#map'}>
            <span aria-hidden="true">←</span> {index ? 'Предыдущая глава' : 'К карте'}
          </a>
          {index + 1 < total ?
            <a className="edition-action" href={storyLink(station.id, index + 1)}>
              {story.chapters[index + 1].title} <span aria-hidden="true">→</span>
            </a> :
            <a className="edition-action" href="#map" onClick={() => onProgress(station.id, total)}>
              Завершить рассказ и вернуться к карте <span aria-hidden="true">→</span>
            </a>}
        </nav>
      </article>
    </div>
  </main>;
}

export default function StoryEdition({ station, chapter, saved, onProgress }) {
  if (station.id === 'gorodets' || station.id === 'chkalovsk') {
    return <VolgaStory key={station.id} station={station} chapter={chapter} saved={saved} onProgress={onProgress} />;
  }

  return <div className="story-edition">
    <header className="edition-masthead">
      <div className="edition-width edition-masthead-inner">
        <a className="edition-brand" href="#map">Экспедиция <span>52</span></a>
        <a className="edition-map-link" href="#map"><span aria-hidden="true">←</span> К карте</a>
      </div>
    </header>
    <StoryReader key={station.id} station={station} requestedChapter={chapter} saved={saved} onProgress={onProgress} />
  </div>;
}
