/* =========================================================
   Configuration globale du jeu
   ========================================================= */

export const STORAGE_KEY = 'pingu-page-save-v1';
export const TOTAL_LEVELS = 5;

/** Résolution logique de référence du monde. */
export const VIEW = { w: 1280, h: 720 };
/** Largeur logique visée sur un écran portrait (la caméra zoome). */
export const PORTRAIT_VIEW_W = 760;

/** Boîte de collision du joueur. */
export const PLAYER = {
  w: 38,
  h: 50,
  visualW: 46,
  visualH: 54,
};

/** Boîte de collision des bugs (le point de données est leur centre au sol). */
export const ENEMY = {
  w: 42,
  h: 32,
};

/** Physique calibrée pour des sauts de ~155 px et ~265 px de portée. */
export const PHYSICS = {
  gravity: 2400,
  moveSpeed: 370,
  accel: 2900,
  airAccel: 1900,
  friction: 3400,
  jump: -860,
  maxFall: 1050,
  coyote: 0.1,
  jumpBuffer: 0.12,
  jumpCut: -260,
};

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'Facile',
    lives: 5,
    enemySpeed: 0.72,
    floodSpeed: 3.4,
    scoreMultiplier: 0.8,
    hint: '5 vies · ennemis lents',
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    lives: 3,
    enemySpeed: 1,
    floodSpeed: 5.4,
    scoreMultiplier: 1,
    hint: '3 vies · équilibre polaire',
  },
  hard: {
    id: 'hard',
    label: 'Difficile',
    lives: 2,
    enemySpeed: 1.35,
    floodSpeed: 7.8,
    scoreMultiplier: 1.25,
    hint: '2 vies · ça va glisser',
  },
};

export const SCORE = {
  fragment: 100,
  stomp: 75,
  levelClear: 500,
  noDamage: 250,
  timeMax: 300,
  timePenalty: 3,
  lifeBonus: 1,
  maxLives: 6,
};

export const MAX_DELTA = 1 / 30;
export const FIXED_STEP = 1 / 120;
