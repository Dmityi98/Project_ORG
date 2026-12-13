import React, { useEffect, useRef, useState } from 'react';

export function matchesAnswer(task, values) {
  return Array.isArray(values) && values.length === task.answer.length &&
    task.answer.every((choice, index) => task.route || task.ordered ? values[index] === choice : values.includes(choice));
}

function DistaffDiagram() {
  return <figure className="volga-distaff">
    <div className="volga-distaff-shape" role="img" aria-label="Узкий выступ с гнездом для гребня соединён с широкой плоской доской">
      <span className="volga-distaff-socket" aria-hidden="true" />
      <span className="volga-distaff-seat" aria-hidden="true" />
    </div>
    <figcaption>Схема донца. Гнездо для гребня слева, место пряхи на широкой части доски справа.</figcaption>
  </figure>;
}

const routeWidth = 1024;
const routeHeight = 816;
const routeLetters = 'АБВГДЕЖ';

function RouteMap({ task, selected, solved, onToggle }) {
  const canvas = useRef(null);
  const { options, points } = task;

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, routeWidth, routeHeight);
    if (selected.length < 2) return;

    context.strokeStyle = '#eccb91';
    context.lineWidth = solved ? 5 : 4;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.setLineDash(solved ? [] : [10, 9]);
    context.beginPath();
    for (const [step, index] of selected.entries()) {
      const [x, y] = points[index];
      const position = [x * routeWidth / 100, y * routeHeight / 100];
      if (step === 0) context.moveTo(...position);
      else context.lineTo(...position);
    }
    context.stroke();
  }, [selected, solved, points]);

  return <div className="volga-route-map" role="group" aria-label="Точки на схеме Северного полушария">
    <img src={import.meta.env.BASE_URL + 'maps/chkalovsk-polar.webp'} alt="" width={routeWidth} height={routeHeight} loading="lazy" />
    <canvas ref={canvas} width={routeWidth} height={routeHeight} aria-hidden="true" />
    {options.map((name, index) => {
      const [x, y] = points[index];
      const order = selected.indexOf(index);
      if (solved && order < 0) return null;
      const style = { '--x': x + '%', '--y': y + '%' };
      const content = <>
        <span className="volga-route-dot" aria-hidden="true">{order >= 0 ? order + 1 : routeLetters[index]}</span>
        <span className="volga-route-label" aria-hidden="true">{name}</span>
      </>;
      const labelBelow = index === 2;
      return solved
        ? <span key={name} className="volga-route-pin volga-route-final" style={style} data-label-below={labelBelow} aria-hidden="true">{content}</span>
        : <button key={name} type="button" className="volga-route-pin" style={style} data-label-below={labelBelow} aria-label={name}
            aria-pressed={order >= 0} onClick={() => onToggle(index)}>{content}</button>;
    })}
  </div>;
}

function Choices({ task, selected, onToggle }) {
  const ordered = task.ordered || task.route;
  return <div className="volga-options" role="group" aria-label={task.route ? 'Пункты маршрута' : 'Варианты ответа'}>
    {task.options.map((label, index) => {
      const order = selected.indexOf(index);
      return <button key={label} type="button" aria-pressed={order >= 0} onClick={() => onToggle(index)}>
        <span className={ordered ? 'volga-route-choice' : 'volga-choice-icon'} aria-hidden="true">
          {order >= 0 ? (ordered ? order + 1 : '✓') : task.route ? routeLetters[index] : ''}
        </span>
        {label}
      </button>;
    })}
  </div>;
}

function OrderDraft({ task, selected }) {
  return <ol className="volga-order" aria-label="Собранная цепочка событий">
    {task.answer.map((_, index) => <li key={index} data-filled={selected[index] !== undefined}>
      <span aria-hidden="true">{index + 1}</span> {task.options[selected[index]] ?? 'Добавьте событие'}
    </li>)}
  </ol>;
}

export function VolgaActivity({ task, answer, onSolve }) {
  const [selected, setSelected] = useState(answer ?? []);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const feedback = useRef(null);
  const solved = matchesAnswer(task, answer);
  const limit = task.answer.length;
  const ordered = task.ordered || task.route;

  useEffect(() => {
    if (solved && submitted) feedback.current?.focus();
  }, [solved, submitted]);

  function check(values) {
    if (values.length < limit) {
      setMessage(limit === 1 ? 'Выберите один вариант.' : `Выберите ${limit} варианта и проверьте ответ.`);
    } else if (matchesAnswer(task, values)) {
      setSubmitted(true);
      onSolve(values);
    } else {
      setMessage(task.wrong);
    }
  }

  function toggle(index) {
    setMessage('');
    if (task.quick) {
      setSelected([index]);
      check([index]);
    } else if (selected.includes(index)) {
      setSelected(selected.filter((choice) => choice !== index));
    } else if (limit === 1) {
      setSelected([index]);
    } else if (selected.length < limit) {
      setSelected([...selected, index]);
    } else {
      setMessage('Снимите один из выбранных вариантов, чтобы добавить новый.');
    }
  }

  return <section className="volga-activity" aria-label={task.title}>
    {!solved && <header className="volga-question">
      <h3>{task.title}</h3>
      <p>{task.prompt}</p>
    </header>}
    <div className={task.diagram || ordered ? 'volga-task-layout' : undefined}>
      {task.diagram && <DistaffDiagram />}
      {task.route && <RouteMap task={task} selected={selected} solved={solved} onToggle={toggle} />}
      {task.ordered && <OrderDraft task={task} selected={selected} />}
      <div className="volga-response">
        {!solved && <>
          <Choices task={task} selected={selected} onToggle={toggle} />
          {!task.quick && <div className="volga-response-actions">
            <button type="button" className="volga-secondary" onClick={() => check(selected)}>
              {task.route ? 'Проверить маршрут' : 'Проверить ответ'}
            </button>
            {ordered && <button type="button" className="volga-text-button" disabled={!selected.length}
              onClick={() => { setSelected([]); setMessage(''); }}>
              Сбросить
            </button>}
          </div>}
        </>}
        <div className="volga-feedback" role="status" ref={feedback} tabIndex={-1}>
          {solved ? <div className="volga-result">
            <h3>{task.resultTitle}</h3>
            <p>{task.result}</p>
            <p className="volga-fragment">Фрагмент слова <strong>{task.fragment}</strong></p>
          </div> : message && <p className="volga-feedback-message">{message}</p>}
        </div>
      </div>
    </div>
  </section>;
}
