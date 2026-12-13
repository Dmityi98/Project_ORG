import { cityQuests } from './cityQuests';

// Идентификаторы коротких заданий сохраняются в localStorage.
export const missions = {
  0: {
    theme: 'География',
    title: 'На слиянии великих рек',
    description: 'Нижний Новгород расположен у слияния двух крупных рек.',
    question: 'Какие реки здесь соединяются?',
    options: ['Волга и Ока', 'Дон и Волга', 'Кама и Ока'],
    answer: 0,
  },
  1: {
    theme: 'Ресурсы',
    title: 'Природный капитал',
    description: 'Заповедник охраняет лесные и болотные экосистемы.',
    question: 'Что является основной задачей заповедника?',
    options: ['Добыча сырья', 'Охрана природы', 'Строительство'],
    answer: 1,
  },
  7: {
    theme: 'Личности',
    title: 'Люди, меняющие будущее',
    description: 'Валерий Чкалов — советский лётчик-испытатель.',
    question: 'С какой сферой связан Чкалов?',
    options: ['Музыка', 'Авиация', 'Медицина'],
    answer: 1,
  },
  8: {
    theme: 'Культура',
    title: 'Ремёсла на берегу Волги',
    description: 'В Городце сохраняют традицию художественной росписи по дереву. С работами мастеров можно познакомиться в музейном комплексе на набережной.',
    question: 'Какой промысел представлен в «Городе мастеров»?',
    options: ['Вологодское кружево', 'Городецкая роспись', 'Скопинская керамика'],
    answer: 1,
  },
};

export const stations = [
  { id: 'nizhny', city: 'Нижний Новгород', mission: 0, coordinates: [56.3269, 44.0059] },
  { id: 'dzerzhinsk', city: 'Дзержинск', coordinates: [56.2442, 43.4554] },
  { id: 'kerzhensky', city: 'Керженский заповедник', mission: 1, coordinates: [56.503375, 44.803895] },
  { id: 'pavlovo', city: 'Павлово', coordinates: [55.96716, 43.06501] },
  { id: 'gorodets', city: 'Городец', mission: 8, coordinates: [56.64204, 43.46383] },
  { id: 'chkalovsk', city: 'Чкаловск', mission: 7, coordinates: [56.76501, 43.26579] },
].map((station, index) => ({
  ...station,
  number: index + 1,
  quest: cityQuests[station.id],
}));
