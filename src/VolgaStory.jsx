import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { photoPath } from './QuestMedia';
import { matchesAnswer, VolgaActivity } from './VolgaActivities';
import './volgaStory.css';

const number = (value) => String(value).padStart(2, '0');
const storyLink = (id, index) => '#story/' + id + (index === undefined ? '' : '/' + (index + 1));
const journalKey = (id) => 'exp52-volga-journal:' + id;

function readJournal(id, chapters) {
  try {
    const stored = JSON.parse(localStorage.getItem(journalKey(id)));
    const chapter = stored?.chapter;
    const answers = Object.fromEntries(chapters.flatMap(({ task }, index) => {
      const answer = stored?.answers?.[index];
      return task && matchesAnswer(task, answer) ? [[index, answer]] : [];
    }));
    return { chapter: Number.isInteger(chapter) && chapters[chapter] ? chapter : null, answers };
  } catch {
    return { chapter: null, answers: {} };
  }
}

function useJournal(id, chapters) {
  const [journal, setJournal] = useState(() => readJournal(id, chapters));
  const current = useRef(journal);

  const save = useCallback((chapter, answerIndex, answer) => {
    const stored = readJournal(id, chapters);
    const answers = { ...current.current.answers, ...stored.answers };
    if (answer !== undefined) answers[answerIndex] = answer;

    const next = { chapter, answers };
    current.current = next;
    setJournal(next);
    try {
      localStorage.setItem(journalKey(id), JSON.stringify(next));
    } catch {
      // В открытом рассказе ответы остаются доступны.
    }
  }, [id, chapters]);

  return [journal, save];
}

function StorySidebar({ station, active, answers, completed, onJump }) {
  const count = Object.keys(answers).length;
  const total = station.story.chapters.filter(({ task }) => task).length;

  return <aside className="sidebar volga-sidebar">
    <a className="brand volga-brand" href="#map" aria-label="Экспедиция 52, карта региона">
      <span className="volga-compass" aria-hidden="true" />
      <span><b>ЭКСПЕДИЦИЯ / 52</b><small>ПОЛЕВОЙ АТЛАС</small></span>
    </a>
    <a className="volga-map-link" href="#map"><span aria-hidden="true">←</span> Карта региона</a>
    <nav className="volga-trail" aria-label="Главы рассказа">
      <h2>Главы рассказа</h2>
      <ol>
        {station.story.chapters.map(({ title }, index) => <li key={title} className={answers[index] ? 'volga-trail-done' : undefined}>
          <a className="volga-trail-step" href={storyLink(station.id, index)} onClick={(event) => onJump(event, index)}
            aria-current={active === index ? 'location' : undefined}>
            <span className="volga-trail-dot" aria-hidden="true">{answers[index] ? '✓' : number(index + 1)}</span>
            <span className="volga-trail-title">{title}</span>
            {answers[index] && <span className="volga-sr">, задание выполнено</span>}
          </a>
        </li>)}
      </ol>
    </nav>
    <div className="side-bottom volga-side-bottom">
      <div className="progress">
        <label htmlFor="volga-progress">Фрагменты слова <b>{count} / {total}</b></label>
        <progress id="volga-progress" value={count} max={total} />
      </div>
      {completed && <p className="volga-completed">✓ Станция пройдена</p>}
    </div>
  </aside>;
}

function StoryChapter({ chapter, index, chapterRef, answer, onSolve }) {
  return <section className="volga-chapter" ref={chapterRef} aria-labelledby={'volga-chapter-' + index}>
    <header className="volga-chapter-heading">
      <p className="volga-place">{chapter.place}</p>
      <h2 id={'volga-chapter-' + index} tabIndex={-1}>{chapter.title}</h2>
    </header>
    <div className="volga-reading volga-narration">
      {chapter.text.map((paragraph, paragraphIndex) => {
        const photos = chapter.illustrations?.[paragraphIndex + 1];
        const portrait = photos?.every((photo) => photo.height >= photo.width);
        return <React.Fragment key={paragraph}>
          <p>{paragraph}</p>
          {photos && <div className="volga-photos" data-orientation={portrait ? 'portrait' : undefined}>
            {photos.map((photo) => <figure key={photo.path} className="volga-feature">
              <img src={photoPath(photo)} alt={photo.alt} width={photo.width} height={photo.height}
                loading={index === 0 && paragraphIndex < 3 ? 'eager' : 'lazy'} decoding="async" />
              <figcaption>{photo.caption}</figcaption>
            </figure>)}
          </div>}
        </React.Fragment>;
      })}
    </div>
    {chapter.task && <VolgaActivity task={chapter.task} answer={answer} onSolve={onSolve} />}
  </section>;
}

function StoryEnding({ station, answers, completed, onJump, onFinish }) {
  const { chapters, companion, wordText } = station.story;
  const parts = chapters.flatMap(({ task }, index) => task ? [{ index, fragment: task.fragment }] : []);
  const missing = parts.find(({ index }) => !answers[index]);
  const word = parts.map(({ fragment }) => fragment).join('');

  return <footer className="volga-ending">
    <div className="volga-word">
      <h2>Слово города</h2>
      {missing ? <>
        <p>Каждый верный ответ открывает часть слова. Соберите все фрагменты.</p>
        <ol className="volga-word-parts" aria-label="Фрагменты слова">
          {parts.map(({ index, fragment }) => <li key={index}>
            {answers[index] ? fragment : <><span aria-hidden="true">· · ·</span><span className="volga-sr">Фрагмент ещё не открыт</span></>}
          </li>)}
        </ol>
      </> : <>
        <p className="volga-unlocked-word">{word}</p>
        <p>{wordText}</p>
      </>}
    </div>
    <nav className="volga-actions" aria-label="Конец рассказа">
      <a className="volga-secondary" href={storyLink(companion.id)}>{companion.city} <span aria-hidden="true">→</span></a>
      {missing
        ? <a className="volga-primary" href={storyLink(station.id, missing.index)} onClick={(event) => onJump(event, missing.index)}>К следующему вопросу</a>
        : <a className="volga-primary" href="#map" onClick={onFinish}>{completed ? 'На карту' : 'Завершить рассказ'}</a>}
    </nav>
  </footer>;
}

export default function VolgaStory({ station, chapter, saved, onProgress }) {
  const { chapters } = station.story;
  const [journal, saveJournal] = useJournal(station.id, chapters);
  const completed = saved === chapters.length;
  const [resume] = useState(() => completed ? 0 : journal.chapter ?? saved);
  const requested = chapter ?? resume;
  const [active, setActive] = useState(requested);
  const scenes = useRef([]);

  const jumpTo = useCallback((index) => {
    const section = scenes.current[index];
    if (!section) return;
    if (index === 0) window.scrollTo(0, 0);
    else section.scrollIntoView({ block: 'start' });
    section.querySelector('h2')?.focus({ preventScroll: true });
    setActive(index);
  }, []);

  useLayoutEffect(() => {
    jumpTo(requested);
  }, [requested, jumpTo]);

  useEffect(() => {
    let frame;
    function updateActive() {
      frame = undefined;
      const readingLine = Math.min(window.innerHeight / 3, 184);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const visible = atEnd ? scenes.current.length - 1
        : scenes.current.findLastIndex((section) => section?.getBoundingClientRect().top <= readingLine);
      setActive(Math.max(visible, 0));
    }
    function requestUpdate() {
      if (frame === undefined) frame = requestAnimationFrame(updateActive);
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    return () => {
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    saveJournal(active);
    onProgress(station.id, active);
  }, [active, station.id, saveJournal, onProgress]);

  function handleJump(event, index) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    // Повторный переход по тому же адресу не вызывает hashchange.
    if (index === requested) {
      if (window.location.hash === storyLink(station.id, index)) event.preventDefault();
      jumpTo(index);
    }
  }

  return <main className="layout volga-story">
    <StorySidebar station={station} active={active} answers={journal.answers} completed={completed} onJump={handleJump} />
    <section className="stage volga-stage" aria-label="Рассказ о городе">
      <header className="map-header volga-station-heading">
        <h1>{station.city}</h1>
        <p>Станция <span className={completed ? 'legend-circle legend-complete' : 'legend-circle'}>
          {number(station.number)}
        </span></p>
      </header>
      <article className="volga-frame" aria-labelledby="volga-story-title">
        <header className="volga-frame-heading"><p id="volga-story-title">{station.story.title}</p></header>
        {chapters.map((scene, index) => <StoryChapter key={scene.title} chapter={scene} index={index} answer={journal.answers[index]}
          chapterRef={(section) => { scenes.current[index] = section; }}
          onSolve={(answer) => saveJournal(index, index, answer)} />)}
        <StoryEnding station={station} answers={journal.answers} completed={completed} onJump={handleJump}
          onFinish={() => onProgress(station.id, chapters.length)} />
      </article>
    </section>
  </main>;
}
