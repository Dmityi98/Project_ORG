import { useEffect, useState } from 'react';
import { stations } from './stations';

const progressKey = 'exp52-city-quests';
const stampsKey = 'exp52';
// Завершённые рассказы этих станций по-прежнему дают отметку на карте.
const formerChapterCounts = { nizhny: 3, kerzhensky: 3 };

export function progressLimit(station) {
  return station.quest?.tasks.length ?? station.story?.chapters.length ?? formerChapterCounts[station.id];
}

function readProgress(serialized) {
  try {
    const saved = JSON.parse(serialized ?? localStorage.getItem(progressKey));
    return Object.fromEntries(stations.flatMap((station) => {
      const count = saved?.[station.id];
      return Number.isInteger(count) && count > 0 ? [[station.id, Math.min(count, progressLimit(station))]] : [];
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

function readLegacyStamps(serialized) {
  try {
    const saved = JSON.parse(serialized ?? localStorage.getItem(stampsKey));
    return Array.isArray(saved) ? [...new Set(saved.filter((stamp) => Number.isInteger(stamp) && stamp >= 0))] : [];
  } catch {
    return [];
  }
}

function mergeStamps(current, saved) {
  const updates = saved.filter((stamp) => !current.includes(stamp));
  return updates.length ? [...current, ...updates] : current;
}

export function useLegacyStamps() {
  const [stamps, setStamps] = useState(readLegacyStamps);

  useEffect(() => {
    try {
      const saved = readLegacyStamps();
      const merged = mergeStamps(stamps, saved);
      if (merged.length > saved.length) localStorage.setItem(stampsKey, JSON.stringify(merged));
      if (merged !== stamps) setStamps(merged);
    } catch {
      // Отметки остаются доступны в открытой вкладке.
    }
  }, [stamps]);

  useEffect(() => {
    function sync(event) {
      if (event.key !== stampsKey || event.newValue === null) return;
      const saved = readLegacyStamps(event.newValue);
      setStamps((current) => mergeStamps(current, saved));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function recordStamp(stamp) {
    setStamps((current) => mergeStamps(current, [stamp]));
  }

  return [stamps, recordStamp];
}
