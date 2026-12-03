/* =========================================================
   Point d'entrée — assemble le jeu et branche l'interface
   ========================================================= */

import { AudioEngine } from './audio.js';
import { FX } from './fx.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { LEVELS } from './levels.js';
import { Store } from './storage.js';
import { UI } from './ui.js';

const store = new Store();
store.load();

const audio = new AudioEngine(store.data.settings);
const input = new Input();
const ui = new UI({ store, audio });

const fx = new FX(
  document.getElementById('stage-fx'),
  document.getElementById('stage-flash'),
  document.getElementById('stage')
);

const game = new Game({
  ui,
  input,
  audio,
  store,
  fx,
  refs: {
    world: document.getElementById('world'),
    stage: document.getElementById('stage'),
    viewport: document.getElementById('stage-viewport'),
    bgFar: document.querySelector('.bg-mountains--far'),
    bgNear: document.querySelector('.bg-mountains--near'),
    bgGlyphs: document.getElementById('bg-glyphs'),
  },
});

input.bind(document.getElementById('touch-controls'));

/* =========================================================
   Audio : déverrouillage au premier geste
   ========================================================= */
function unlockAudio() {
  audio.unlock();
  audio.applySettings(store.data.settings);
}

window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
window.addEventListener('keydown', unlockAudio, { once: true });

function toggleMute() {
  const settings = store.data.settings;
  settings.muted = !settings.muted;
  store.persist();
  audio.applySettings(settings);
  ui.updateSoundIcon();
  if (!settings.muted) {
    audio.unlock();
    audio.play('select');
  }
}

/* =========================================================
   Branchement interface → moteur
   ========================================================= */
ui.setHandlers({
  onPlay: () => {
    unlockAudio();
    game.startRun(0);
  },

  onContinue: () => {
    unlockAudio();
    const index = Math.min(store.data.unlocked - 1, LEVELS.length - 1);
    game.startRun(Math.max(0, index));
  },

  onSelectLevel: (index) => {
    unlockAudio();
    game.startRun(index);
  },

  onPause: () => game.pause(),
  onResume: () => game.resume(),
  onRestart: () => game.restartLevel(),

  onQuit: async () => {
    const confirmed = await ui.confirm(
      'Quitter la section ?',
      'La progression du niveau en cours sera perdue. Les niveaux déjà terminés restent débloqués.'
    );
    if (confirmed) game.quitToMenu();
    else game.resume();
  },

  onMuteToggle: () => toggleMute(),

  onProgressReset: () => {
    game.quitToMenu();
    ui.showTitle();
  },
});

/* =========================================================
   Raccourcis globaux
   ========================================================= */
window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented) return;

  const target = event.target;
  if (
    target instanceof HTMLElement &&
    target.matches('input, textarea, select, [contenteditable="true"]')
  ) {
    return;
  }

  const dialogOpen = Boolean(document.querySelector('dialog[open]'));

  if (event.code === 'KeyM' && !dialogOpen) {
    event.preventDefault();
    toggleMute();
    return;
  }

  if (event.code === 'Escape') {
    if (dialogOpen) return; // les dialogues gèrent leur propre fermeture
    if (game.state === 'playing') {
      event.preventDefault();
      game.pause();
    } else if (game.state === 'paused') {
      event.preventDefault();
      game.resume();
    }
    return;
  }

  if (game.state !== 'playing' || dialogOpen) return;

  if (event.code === 'KeyI') {
    event.preventDefault();
    game.toggleInspector();
  } else if (event.code === 'KeyR') {
    event.preventDefault();
    game.restartLevel();
  }
});

/* =========================================================
   Cycle de vie de la fenêtre
   ========================================================= */
let resizeFrame = 0;
function handleResize() {
  window.cancelAnimationFrame(resizeFrame);
  resizeFrame = window.requestAnimationFrame(() => game.resize());
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => {
  window.setTimeout(() => game.resize(), 180);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.pause();
});

if (document.fonts?.ready) {
  document.fonts.ready.then(() => game.resize()).catch(() => {});
}

/* =========================================================
   API de démonstration / debug (console)
   ========================================================= */
window.Pingu = {
  game,
  ui,
  store,
  audio,
  levels: LEVELS,
  start: (index = 0) => game.startRun(index),
  collectAll: () => game.debugCollectAll(),
  complete: () => game.debugComplete(),
  next: () => game.debugNext(),
  damage: () => game.debugDamage(),
  unlockAll: () => {
    store.update((save) => {
      save.unlocked = LEVELS.length;
    });
    ui.updateSaveUI();
  },
  resetSave: () => {
    store.reset();
    ui.syncSettings();
    ui.applySettings();
    ui.updateSaveUI();
  },
};
