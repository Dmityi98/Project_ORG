import React, { useEffect, useRef, useState } from 'react';
import { cityQuests } from './cityQuests';
import './cityQuest.css';

const budgetLimit = 10;
const imagePath = (photo) => `${import.meta.env.BASE_URL}quests/${photo.file}.jpg`;
const sameOrder = (values, expected) => expected.every((value, index) => values[index] === value);
const toggle = (items, item) => items.includes(item) ? items.filter((value) => value !== item) : [...items, item];

export function loadQuestProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('exp52-city-quests'));
    return Object.fromEntries(Object.entries(cityQuests).map(([id, quest]) => {
      const completed = saved?.[id];
      return [id, Number.isInteger(completed) ? Math.min(quest.tasks.length, Math.max(0, completed)) : 0];
    }));
  } catch {
    return {};
  }
}

function Source({ source }) {
  return <a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>;
}

function Photo({ photo, expand = false }) {
  const img = <img src={imagePath(photo)} alt={photo.alt} />;
  return (
    <figure className="quest-photo">
      {expand ? <a href={imagePath(photo)} target="_blank" rel="noreferrer" aria-label="Открыть архивный снимок крупнее">{img}</a> : img}
      <figcaption>{photo.credit}{photo.url && <> <Source source={{ url: photo.url, label: 'Карточка источника' }} /></>}</figcaption>
    </figure>
  );
}

function OrderList({ task, order, update }) {
  const [dragged, setDragged] = useState(null);

  function move(item, targetIndex) {
    const next = order.filter((value) => value !== item);
    next.splice(targetIndex, 0, item);
    update(next);
  }

  return <>
    <p className="quest-hint">Перетащите карточки или переставьте их кнопками ↑ и ↓.</p>
    <ol className="quest-order">
      {order.map((item, index) => (
        <li key={item} className={dragged === item ? 'dragging' : ''} draggable
          onDragStart={(event) => {
            event.dataTransfer.setData('text/plain', String(item));
            event.dataTransfer.effectAllowed = 'move';
            setDragged(item);
          }}
          onDragEnd={() => setDragged(null)}
          onDragOver={(event) => dragged !== null && event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            if (dragged !== null) move(dragged, index);
            setDragged(null);
          }}>
          <span className="order-grip" aria-hidden="true">⠿</span>
          <div>{task.items[item].label && <strong>{task.items[item].label}</strong>}{task.items[item].text}</div>
          <div className="quest-arrows">
            <button type="button" disabled={index === 0} onClick={() => move(item, index - 1)} aria-label={`Выше: ${task.items[item].label || task.items[item].text}`}>↑</button>
            <button type="button" disabled={index === order.length - 1} onClick={() => move(item, index + 1)} aria-label={`Ниже: ${task.items[item].label || task.items[item].text}`}>↓</button>
          </div>
        </li>
      ))}
    </ol>
  </>;
}

function Questions({ questions, values, update }) {
  return questions.map((question, index) => (
    <fieldset className="quest-question" key={question.title}>
      <legend>{questions.length > 1 ? `${index + 1}. ` : ''}{question.title}</legend>
      {question.options.map((option, choice) => (
        <label key={option} className="quest-choice">
          <input type="radio" name={`question-${index}`} value={choice} checked={values[index] === choice} onChange={() => update(index, choice)} />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  ));
}

function MatchSelect({ name, options, value, onChange }) {
  return (
    <select aria-label={name} value={value ?? ''} onChange={(event) => onChange(event.target.value === '' ? undefined : Number(event.target.value))}>
      <option value="">Выберите вариант</option>
      {options.map((option, index) => <option key={option} value={index}>{option}</option>)}
    </select>
  );
}

function QuestTask({ task, onPass, onNext, last }) {
  const [order, setOrder] = useState(task.initial || []);
  const [values, setValues] = useState({});
  const [selected, setSelected] = useState([]);
  const [collectionReady, setCollectionReady] = useState(false);
  const [priority, setPriority] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [passed, setPassed] = useState(false);
  const matchHeading = useRef(null);
  const nextButton = useRef(null);
  const cost = task.kind === 'budget' ? selected.reduce((total, item) => total + task.items[item].cost, 0) : 0;

  useEffect(() => {
    if (collectionReady) matchHeading.current?.focus();
  }, [collectionReady]);

  useEffect(() => {
    if (passed) nextButton.current?.focus();
  }, [passed]);

  function check(event) {
    event.preventDefault();
    if (passed) return;
    if (task.kind === 'order' && !sameOrder(order, task.solution)) {
      setFeedback(task.id === 'D1' ? 'Проверьте даты. Самое раннее событие должно быть первым.' : 'Сверьтесь с музейным описанием. Что нужно изготовить прежде, чем соединять детали?');
      return;
    }
    if (task.questions && !task.questions.every((question, index) => values[index] === question.answer)) {
      setFeedback(task.id === 'D1' ? 'Выберите вывод, который следует из хронологии.' : 'Пересмотрите ответы. Отделите то, что видно на фотографии, от предположений.');
      return;
    }
    if (task.kind === 'match' && !sameOrder(values, task.solution)) {
      setFeedback('Проверьте, где речь о промышленности, где — о статусе города, а где утверждение выходит за пределы источника.');
      return;
    }
    if (task.kind === 'collection') {
      if (!collectionReady) {
        if (selected.length !== task.solution.length || !task.solution.every((item) => selected.includes(item))) {
          setFeedback('Проверьте материал и назначение предметов. В коллекции должна остаться только металлообработка.');
          return;
        }
        setCollectionReady(true);
        setFeedback('');
        return;
      }
      if (!sameOrder(values, task.names)) {
        setFeedback('Проверьте подписи. Каждой карточке подходит одно название.');
        return;
      }
    }
    if (task.kind === 'budget') {
      if (cost > budgetLimit || !selected.includes(1) || (!selected.includes(0) && !selected.includes(3))) {
        setFeedback('В пределах 10 жетонов включите меру профилактики и хотя бы один способ собрать или открыть данные.');
        return;
      }
      if (priority === null) {
        setFeedback('Выберите главный принцип вашего плана.');
        return;
      }
    }
    setPassed(true);
    setFeedback(task.explanation);
    onPass();
  }

  function updateValue(index, value) {
    setValues((current) => ({ ...current, [index]: value }));
    setFeedback('');
  }

  return (
    <form className="quest-form" onSubmit={check}>
      {task.note && <p className="quest-note">{task.note}</p>}
      {task.photo && <Photo photo={task.photo} expand />}
      <fieldset className="quest-inputs" disabled={passed} aria-label="Ответ на задание">
        {task.kind === 'order' && <OrderList task={task} order={order} update={(next) => {
          if (!passed) {
            setOrder(next);
            setFeedback('');
          }
        }} />}
        {task.questions && <Questions questions={task.questions} values={values} update={updateValue} />}
        {task.kind === 'match' && <div className="quest-match">
          {task.items.map((text, index) => (
            <label key={text}><span>{text}</span><MatchSelect name={`Категория досье ${index + 1}`} options={task.options} value={values[index]} onChange={(value) => updateValue(index, value)} /></label>
          ))}
        </div>}
        {task.kind === 'collection' && <>
          {collectionReady && <h3 ref={matchHeading} tabIndex={-1}>Подпишите отобранные карточки</h3>}
          <div className="quest-collection">
            {(collectionReady ? task.solution : task.items.map((_, index) => index)).map((item) => {
              const photo = task.items[item];
              return <div key={item} className="quest-specimen">
                {collectionReady ? <>
                  <Photo photo={photo} />
                  <MatchSelect name={`Название карточки ${item + 1}`} options={task.options} value={values[item]} onChange={(value) => updateValue(item, value)} />
                </> : <>
                  <label className="quest-specimen-pick">
                  <input type="checkbox" checked={selected.includes(item)} onChange={() => {
                    setSelected((current) => toggle(current, item));
                    setFeedback('');
                  }} />
                  <span className="quest-specimen-ref">Карточка {String.fromCharCode(65 + item)}</span>
                  </label>
                  <Photo photo={photo} />
                </>}
              </div>;
            })}
          </div>
        </>}
        {task.kind === 'budget' && <>
          <p className="quest-hint">Учебная модель. Вы можете потратить меньше 10 жетонов.</p>
          <label className="quest-budget-label" htmlFor={`budget-${task.id}`}>Потрачено <strong>{cost} / {budgetLimit} жетонов</strong></label>
          <progress className="quest-budget" id={`budget-${task.id}`} max={budgetLimit} value={cost} />
          <div className="quest-measures">
            {task.items.map((item, index) => (
              <label className="quest-choice quest-measure" key={item.text}>
                <input type="checkbox" checked={selected.includes(index)} disabled={!selected.includes(index) && cost + item.cost > budgetLimit} onChange={() => {
                  setSelected((current) => toggle(current, index));
                  setFeedback('');
                }} />
                <span><strong>{item.text}</strong><small>{item.description}</small></span>
                <span className="quest-cost">{item.cost}</span>
              </label>
            ))}
          </div>
          <fieldset className="quest-question quest-priority">
            <legend>Какой принцип для вас главный?</legend>
            {task.priorities.map((text, index) => (
              <label className="quest-choice" key={text}><input type="radio" name="priority" checked={priority === index} onChange={() => {
                setPriority(index);
                setFeedback('');
              }} />{text}</label>
            ))}
          </fieldset>
        </>}
      </fieldset>
      {feedback && <div className={`quest-feedback ${passed ? 'quest-feedback-pass' : ''}`} role="status">
        <strong>{passed ? 'Задание выполнено' : 'Попробуйте ещё раз'}</strong>
        <p>{passed && task.kind === 'budget' && `Вы выбрали принцип «${task.priorities[priority].toLowerCase()}». `}{feedback}</p>
        {passed && task.source && <Source source={task.source} />}
      </div>}
      <div className="quest-actions">
        {passed
          ? <button className="quest-button" type="button" ref={nextButton} onClick={onNext}>{last ? 'Получить печать' : 'Следующее задание'} <span aria-hidden="true">↗</span></button>
          : <button className="quest-button" type="submit">{task.kind === 'collection' && !collectionReady ? 'Проверить коллекцию' : 'Проверить ответ'} <span aria-hidden="true">↗</span></button>}
      </div>
    </form>
  );
}

export default function CityQuest({ quest, number, completed, onProgress, onMap }) {
  const [screen, setScreen] = useState('intro');
  const [step, setStep] = useState(0);
  const heading = useRef(null);
  const total = quest.tasks.length;
  const task = quest.tasks[step];

  useEffect(() => {
    if (screen !== 'intro') heading.current?.focus();
  }, [screen, step]);

  function begin() {
    if (completed >= total) {
      setScreen('reward');
    } else {
      setStep(completed);
      setScreen('task');
    }
  }

  if (screen === 'intro') return <>
    <section className="quest-cover" style={{ '--quest-cover': `url("${imagePath(quest.cover)}")` }}>
      <div className="quest-cover-content">
        <p className="quest-index">СТАНЦИЯ {number} / {quest.theme}</p>
        <span className="quest-city">{quest.city}</span>
        <h2 id="panel-title">{quest.title}</h2>
      </div>
    </section>
    <div className="quest-inner quest-intro">
      <small className="quest-photo-credit">{quest.cover.credit}</small>
      <p className="quest-lead">{quest.intro}</p>
      <ul className="quest-meta"><li>{total} задания</li><li>{quest.time}</li><li>Печать «{quest.stamp}»</li></ul>
      <div className="quest-actions">
        <button className="quest-button" onClick={begin}>{completed >= total ? 'Открыть награду' : completed ? 'Продолжить исследование' : 'Начать исследование'} <span aria-hidden="true">↗</span></button>
        {completed > 0 && <span className="quest-hint">Выполнено {completed} из {total}</span>}
      </div>
      <details className="quest-sources"><summary>Материалы досье</summary>
        <ul>{quest.sources.map((source) => <li key={source.url}><Source source={source} /></li>)}</ul>
      </details>
    </div>
  </>;

  if (screen === 'reward') return <div className="quest-inner quest-reward">
    <p className="quest-index">ДНЕВНИК / {quest.city}</p>
    <h2 id="panel-title" ref={heading} tabIndex={-1}>Станция пройдена</h2>
    <div className="quest-stamp"><span>ЭКСПЕДИЦИЯ 52</span><strong>{quest.stamp}</strong><span>{quest.city}</span></div>
    <p>{quest.reward}</p>
    <div className="quest-word"><span>СЛОВО-ФРАГМЕНТ</span><strong>{quest.word}</strong></div>
    <details className="quest-sources">
      <summary>Артефакт дневника · {quest.artifact}</summary>
      <Photo photo={quest.artifactPhoto || quest.cover} expand />
    </details>
    <div className="quest-actions"><button className="quest-button" onClick={onMap}>К карте станций ↗</button></div>
  </div>;

  return <div className="quest-inner quest-task">
    <header className="quest-task-header">
      <p className="quest-index">{quest.city} / {task.id}</p>
      <span className="quest-task-count">Задание {step + 1} из {total}</span>
      <h2 id="panel-title" ref={heading} tabIndex={-1}>{task.title}</h2>
      <div className="quest-steps" aria-label={`Выполнено ${completed} из ${total}`}>
        {quest.tasks.map(({ id }, index) => <span key={id} className={index < completed ? 'filled' : ''} />)}
      </div>
    </header>
    <p className="quest-lead">{task.prompt}</p>
    <QuestTask key={task.id} task={task} onPass={() => onProgress(step + 1)} last={step === total - 1}
      onNext={() => step + 1 === total ? setScreen('reward') : setStep(step + 1)} />
  </div>;
}
