import React from 'react';

function GuidePhoto({ file, alt, original, author, licenseVersion }) {
  const source = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(original.replaceAll(' ', '_'));
  return (
    <figure className="guide-photo">
      <img src={`${import.meta.env.BASE_URL}guide/${file}.webp`} alt={alt} loading="lazy" />
      <figcaption>
        <a href={source} target="_blank" rel="noreferrer">{author} · Wikimedia Commons</a>
        {' · '}
        <a href={`https://creativecommons.org/licenses/by-sa/${licenseVersion}/`} target="_blank" rel="noreferrer">CC BY-SA {licenseVersion}</a>
        {' · уменьшено'}
      </figcaption>
    </figure>
  );
}

export default function RegionGuide() {
  return (
    <>
      <h2 id="panel-title">Экспедиция 52</h2>
      <p>Тематический путеводитель о том, как Волга, Ока и их притоки повлияли на развитие Нижегородской области.</p>

      <h3>Реки и города</h3>
      <p>Нижний Новгород вырос у слияния Волги и Оки. Пристани у Стрелки принимали грузы для ярмарки, а Павлово на Оке и Городец на Волге развивались как центры местных ремёсел.</p>
      <p><a href="https://irgsno.ru/strelka/issledovanie" target="_blank" rel="noreferrer">История Стрелки ↗</a></p>
      <GuidePhoto file="strelka" alt="Стрелка и слияние рек на панораме с кремлёвского холма"
        original="View of the Nizhny Novgorod from the Kremlin.jpg" author="Алексей Трефилов" licenseVersion="4.0" />

      <h3>Ремесло и промышленность</h3>
      <p>В Павлове мастера делали ножи и фигурные замки. Городецкие мастера расписывали деревянные изделия. В XX веке производственный профиль области дополнила химическая промышленность Дзержинска.</p>
      <p><a href="https://pavlovohistory.ru/" target="_blank" rel="noreferrer">Павловский исторический музей ↗</a></p>
      <GuidePhoto file="pavlovo-museum" alt="Кирпичная усадьба Гомулина, в которой работает исторический музей"
        original="Museum Pavlovo.jpg" author="Serss" licenseVersion="3.0" />

      <h3>Память и природа</h3>
      <p>Феодоровский монастырь хранит память об Александре Невском, а музеи Чкаловска — о Валерии Чкалове и Ростиславе Алексееве. На Керженце заповедник охраняет пойменные леса, озёра и болота волжского бассейна.</p>
      <p><a href="https://old.kerzhenskiy.ru/osnovnye-napravleniya-deyatelnosti/mezhdunarodnyy-status/biosfernaya-territoriya/" target="_blank" rel="noreferrer">Биосферная территория Нижегородского Заволжья ↗</a></p>
      <GuidePhoto file="kerzhenets-floodplain" alt="Река Керженец и лес на территории заповедника"
        original="Керженский заповедник река.jpg" author="Olga-lisenkova" licenseVersion="4.0" />
    </>
  );
}
