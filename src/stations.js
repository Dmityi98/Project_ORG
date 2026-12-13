import { regionalStories } from './regionalStories';
import { volgaStories } from './volgaStories';

const stories = { ...regionalStories, ...volgaStories };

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
  story: stories[station.id],
}));
