import { useEffect, useState } from 'react';
import { stations } from './stations';

const progressKey = 'exp52-city-quests';

function readProgress(serialized) {
  try {
    const saved = JSON.parse(serialized ?? localStorage.getItem(progressKey));
    return Object.fromEntries(stations.flatMap(({ id, story }) => {
      const count = saved?.[id];
      return Number.isInteger(count) && count > 0 ? [[id, Math.min(count, story.chapters.length)]] : [];
    }));
  } catch {
    return {};
  }
}

function mergeProgress(current, saved) {
  const updates = Object.entries(saved).filter(([id, count]) => count > (current[id] || 0));
  return updates.length ? { ...current, ...Object.fromEntries(updates) } : current;
}

export function useStoryProgress() {
  const [progress, setProgress] = useState(readProgress);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(progressKey);
      const merged = mergeProgress(progress, readProgress(saved));
      const updated = JSON.stringify(merged);
      if (saved !== updated) localStorage.setItem(progressKey, updated);
      if (merged !== progress) setProgress(merged);
    } catch {
      // Прогресс остаётся доступен в открытой вкладке.
    }
  }, [progress]);

  useEffect(() => {
    function sync(event) {
      if (event.key !== progressKey || event.newValue === null) return;
      const saved = readProgress(event.newValue);
      setProgress((current) => mergeProgress(current, saved));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  return [progress, setProgress];
}

export function readLegacyStamps() {
  try {
    const saved = JSON.parse(localStorage.getItem('exp52'));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}
