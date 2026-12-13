import React from 'react';
import { QuestPhoto } from './QuestMedia';
import { photos } from './storyPhotos';

export default function RegionGuide() {
  return (
    <>
      <h2 id="panel-title">Экспедиция 52</h2>
      <p>Тематический путеводитель о том, как Волга, Ока и их притоки повлияли на развитие Нижегородской области.</p>

      <h3>Реки и города</h3>
      <p>Нижний Новгород вырос у слияния Волги и Оки. Пристани у Стрелки принимали грузы для ярмарки, а Павлово на Оке и Городец на Волге развивались как центры местных ремёсел.</p>
      <p><a href="https://irgsno.ru/strelka/issledovanie" target="_blank" rel="noreferrer">История Стрелки ↗</a></p>
      <QuestPhoto photo={photos.strelka} className="guide-photo" />

      <h3>Ремесло и промышленность</h3>
      <p>В Павлове мастера делали ножи и фигурные замки. Городецкие мастера расписывали деревянные изделия. В XX веке производственный профиль области дополнила химическая промышленность Дзержинска.</p>
      <p><a href="https://pavlovohistory.ru/" target="_blank" rel="noreferrer">Павловский исторический музей ↗</a></p>
      <QuestPhoto photo={photos.pavlovo} className="guide-photo" />

      <h3>Память и природа</h3>
      <p>Феодоровский монастырь хранит память об Александре Невском, а музеи Чкаловска — о Валерии Чкалове и Ростиславе Алексееве. На Керженце заповедник охраняет пойменные леса, озёра и болота волжского бассейна.</p>
      <p><a href="https://old.kerzhenskiy.ru/osnovnye-napravleniya-deyatelnosti/mezhdunarodnyy-status/biosfernaya-territoriya/" target="_blank" rel="noreferrer">Биосферная территория Нижегородского Заволжья ↗</a></p>
      <QuestPhoto photo={photos.forest} className="guide-photo" />

      <section className="guide-city">
        <h3>Городец. От ремесла к наследию</h3>
        <p>В XIX веке волжский Городец был рынком сбыта для мастеров из деревень по Узоле. Донца прялок, которые продавались на ярмарках, дали начало городецкой росписи. Сегодня в Городце можно увидеть и старинные донца, и более поздние работы, созданные уже для другого быта.</p>
        <QuestPhoto photo={photos.gorodets} className="guide-photo" />
        <p><a href="https://artgor.ru/museum/" target="_blank" rel="noreferrer">Музей городецкой росписи ↗</a></p>
      </section>

      <section className="guide-city">
        <h3>Чкаловск. От Волги к Северному полюсу</h3>
        <p>Василёво получило имя своего земляка после беспосадочного перелёта в США в 1937 году. Мемориальный комплекс включает родной дом лётчика и ангар с АНТ-25. Вместе они показывают связь волжского посёлка с историей дальних перелётов.</p>
        <QuestPhoto photo={photos.chkalovsk} className="guide-photo" />
        <p><a href="https://www.culture.ru/institutes/10287/memorialnyi-muzei-v-p-chkalova" target="_blank" rel="noreferrer">Мемориальный комплекс на портале «Культура.РФ» ↗</a></p>
      </section>
    </>
  );
}
