/* =========================================================
   Sauvegarde locale (LocalStorage) — aucune donnée réseau
   ========================================================= */

import { STORAGE_KEY, TOTAL_LEVELS, DIFFICULTIES } from './config.js';

export function defaultSave() {
  return {
    version: 1,
    bestScore: 0,
    unlocked: 1,
    completed: [],
    difficulty: 'normal',
    settings: {
      music: true,
      musicVolume: 42,
      sfx: true,
      sfxVolume: 70,
      muted: false,
      reducedMotion: false,
      touchControls: true,
    },
    stats: {
      fragments: 0,
      deaths: 0,
      runs: 0,
      wins: 0,
    },
  };
}

function normalize(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;

  const save = {
    ...base,
    ...raw,
    settings: { ...base.settings, ...(raw.settings || {}) },
    stats: { ...base.stats, ...(raw.stats || {}) },
    completed: Array.isArray(raw.completed)
      ? [...new Set(raw.completed.filter((n) => Number.isInteger(n) && n >= 0 && n < TOTAL_LEVELS))]
      : [],
  };

  save.bestScore = Math.max(0, Number(save.bestScore) || 0);
  save.unlocked = Math.min(TOTAL_LEVELS, Math.max(1, Number(save.unlocked) || 1));
  if (!DIFFICULTIES[save.difficulty]) save.difficulty = 'normal';

  save.settings.musicVolume = Math.min(100, Math.max(0, Number(save.settings.musicVolume) || 0));
  save.settings.sfxVolume = Math.min(100, Math.max(0, Number(save.settings.sfxVolume) || 0));
  save.settings.music = Boolean(save.settings.music);
  save.settings.sfx = Boolean(save.settings.sfx);
  save.settings.muted = Boolean(save.settings.muted);
  save.settings.reducedMotion = Boolean(save.settings.reducedMotion);
  save.settings.touchControls = Boolean(save.settings.touchControls);

  save.stats.fragments = Math.max(0, Number(save.stats.fragments) || 0);
  save.stats.deaths = Math.max(0, Number(save.stats.deaths) || 0);
  save.stats.runs = Math.max(0, Number(save.stats.runs) || 0);
  save.stats.wins = Math.max(0, Number(save.stats.wins) || 0);

  return save;
}

export class Store {
  constructor() {
    this.data = defaultSave();
    this.available = true;
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) this.data = normalize(JSON.parse(raw));
    } catch (err) {
      console.warn('[Pingu] LocalStorage indisponible, sauvegarde en mémoire.', err);
      this.available = false;
    }
    return this.data;
  }

  persist() {
    if (!this.available) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[Pingu] Impossible de sauvegarder.', err);
      this.available = false;
    }
  }

  update(mutator) {
    mutator(this.data);
    this.persist();
    return this.data;
  }

  reset() {
    this.data = defaultSave();
    this.persist();
    return this.data;
  }

  markLevelComplete(index) {
    this.update((save) => {
      if (!save.completed.includes(index)) save.completed.push(index);
      save.unlocked = Math.min(TOTAL_LEVELS, Math.max(save.unlocked, index + 2));
    });
  }

  addStats(patch) {
    this.update((save) => {
      for (const [key, value] of Object.entries(patch)) {
        if (typeof save.stats[key] === 'number') save.stats[key] += value;
      }
    });
  }

  recordBest(score) {
    let isBest = false;
    this.update((save) => {
      if (score > save.bestScore) {
        save.bestScore = score;
        isBest = true;
      }
    });
    return isBest;
  }

  get controlPercent() {
    const save = this.data;
    if (save.completed.length >= TOTAL_LEVELS) return 100;
    const base = save.completed.length / TOTAL_LEVELS;
    return Math.round(base * 100);
  }
}
