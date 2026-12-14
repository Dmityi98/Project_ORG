import { cityQuests } from './cityQuests';
import { volgaStories } from './volgaStories';

const quizzes = {
  nizhny: {
    theme: 'География',
    title: 'На слиянии великих рек',
    description: 'Нижний Новгород расположен у слияния двух крупных рек.',
    question: 'Какие реки здесь соединяются?',
    options: ['Волга и Ока', 'Дон и Волга', 'Кама и Ока'],
    answer: 0,
    source: { label: 'История Стрелки', url: 'https://irgsno.ru/strelka/issledovanie' },
  },
  kerzhensky: {
    theme: 'Ресурсы',
    title: 'Природный капитал',
    description: 'Заповедник охраняет лесные и болотные экосистемы.',
    question: 'Что является основной задачей заповедника?',
    options: ['Добыча сырья', 'Охрана природы', 'Строительство'],
    answer: 1,
    source: { label: 'Керженский заповедник', url: 'https://kerzhenskiy.ru/place/kerzhenskij-zapovednik/' },
  },
};

// Старые числовые идентификаторы нужны для отметок экспедиции в localStorage.
export const stations = [
  { id: 'nizhny', city: 'Нижний Новгород', legacyMission: 0, coordinates: [56.3269, 44.0059] },
  { id: 'dzerzhinsk', city: 'Дзержинск', coordinates: [56.2442, 43.4554] },
  { id: 'kerzhensky', city: 'Керженский заповедник', legacyMission: 1, coordinates: [56.503375, 44.803895] },
  { id: 'pavlovo', city: 'Павлово', coordinates: [55.96716, 43.06501] },
  { id: 'gorodets', city: 'Городец', legacyMission: 8, coordinates: [56.64204, 43.46383] },
  { id: 'chkalovsk', city: 'Чкаловск', legacyMission: 7, coordinates: [56.76501, 43.26579] },
].map((station, index) => ({
  ...station,
  number: index + 1,
  quiz: quizzes[station.id],
  quest: cityQuests[station.id],
  story: volgaStories[station.id],
}));
