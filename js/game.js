/* =========================================================
   Moteur de jeu — boucle, états, score, vies, caméra
   ========================================================= */

import {
  DIFFICULTIES,
  ENEMY,
  FIXED_STEP,
  MAX_DELTA,
  PORTRAIT_VIEW_W,
  SCORE,
  TOTAL_LEVELS,
  VIEW,
} from './config.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { clamp, lerp } from './physics.js';
import { LEVELS } from './levels.js';

const formatNumber = (value) => new Intl.NumberFormat('fr-FR').format(Math.round(value));

export class Game {
  constructor({ ui, input, audio, store, fx, refs }) {
    this.ui = ui;
    this.input = input;
    this.audio = audio;
    this.store = store;
    this.fx = fx;

    this.worldEl = refs.world;
    this.stageEl = refs.stage;
    this.viewport = refs.viewport;
    this.bgFar = refs.bgFar;
    this.bgNear = refs.bgNear;
    this.bgGlyphs = refs.bgGlyphs;

    this.state = 'idle';
    this.level = null;
    this.player = null;
    this.levelIndex = 0;
    this.difficulty = DIFFICULTIES.normal;

    this.score = 0;
    this.lives = 3;
    this.maxLives = 3;
    this.scoreAtLevelStart = 0;
    this.livesAtLevelStart = 3;

    this.levelTime = 0;
    this.totalTime = 0;
    this.damageTaken = 0;
    this.introTimer = 0;
    this.resultTimer = 0;
    this.resultShown = false;
    this.summary = null;

    this.cameraX = 0;
    this.viewW = VIEW.w;
    this.scale = 1;
    this.lastFocusId = null;
    this.exitToastAt = 0;

    this.lastTime = 0;
    this.acc = 0;

    this.resize();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  /* =======================================================
     Dimensions / caméra
     ======================================================= */
  resize() {
    const rect = this.viewport.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const portrait = width / height < 0.9 && width < 820;

    this.viewW = portrait ? PORTRAIT_VIEW_W : VIEW.w;
    this.scale = Math.min(width / this.viewW, height / VIEW.h);

    this.stageEl.style.width = `${this.viewW}px`;
    this.stageEl.style.height = `${VIEW.h}px`;
    this.stageEl.style.setProperty('--stage-scale', this.scale.toFixed(4));

    if (this.level) {
      this.cameraX = this.level.clampCamera(this.cameraX, this.viewW);
      this.applyCamera();
    }
  }

  updateCamera(dt, snap = false) {
    if (!this.level || !this.player) return;
    const lookAhead = this.player.facing === 'right' ? 42 : -42;
    const target = this.level.clampCamera(
      this.player.x + this.player.w / 2 - this.viewW * 0.45 + lookAhead,
      this.viewW
    );

    if (snap) {
      this.cameraX = target;
    } else {
      this.cameraX = lerp(this.cameraX, target, 1 - Math.exp(-7 * dt));
    }
    this.cameraX = this.level.clampCamera(this.cameraX, this.viewW);
    this.applyCamera();
  }

  applyCamera() {
    this.worldEl.style.transform = `translate3d(${-this.cameraX.toFixed(2)}px, 0, 0)`;
    if (this.bgFar) this.bgFar.style.transform = `translate3d(${(-this.cameraX * 0.12).toFixed(2)}px, 0, 0)`;
    if (this.bgNear) this.bgNear.style.transform = `translate3d(${(-this.cameraX * 0.26).toFixed(2)}px, 0, 0)`;
    if (this.bgGlyphs) this.bgGlyphs.style.transform = `translate3d(${(-this.cameraX * 0.06).toFixed(2)}px, 0, 0)`;
  }

  screenX(worldX) {
    return worldX - this.cameraX;
  }

  /* =======================================================
     Cycle de vie
     ======================================================= */
  startRun(index = 0) {
    const difficulty = DIFFICULTIES[this.store.data.difficulty] || DIFFICULTIES.normal;
    this.difficulty = difficulty;
    this.lives = difficulty.lives;
    this.maxLives = difficulty.lives;
    this.score = 0;
    this.totalTime = 0;
    this.scoreAtLevelStart = 0;
    this.livesAtLevelStart = difficulty.lives;
    this.store.addStats({ runs: 1 });
    this.loadLevel(index, { restart: false });
  }

  loadLevel(index, { restart = false } = {}) {
    if (!restart) {
      this.scoreAtLevelStart = this.score;
      this.livesAtLevelStart = this.lives;
    } else {
      this.score = this.scoreAtLevelStart;
      this.lives = this.livesAtLevelStart;
      this.maxLives = Math.max(this.maxLives, this.lives);
    }

    this.levelIndex = clamp(index, 0, LEVELS.length - 1);
    this.level = new Level(LEVELS[this.levelIndex], this.worldEl, this.levelHooks());
    this.player = new Player(this.worldEl, this.level.def.spawn, this.playerHooks());

    this.levelTime = 0;
    this.damageTaken = 0;
    this.lastFocusId = null;
    this.exitToastAt = 0;
    this.introTimer = 1.85;
    this.resultTimer = 0;
    this.resultShown = false;
    this.summary = null;
    this.state = 'intro';

    this.input.enabled = false;
    this.input.releaseAll();
    this.input.flush();
    this.acc = 0;

    this.ui.hideResult();
    this.ui.hidePause();
    this.ui.closeDom();
    this.ui.showGame();
    this.ui.prepareGame(this.level);
    this.ui.showBanner(this.level.def);
    this.ui.setCorruption(this.levelIndex === LEVELS.length - 1);
    this.ui.updateHud(this.hudData());
    this.audio.setDucked(false);
    this.audio.play('select');

    this.updateCamera(0, true);
    this.ui.maybeShowRotateHint();
  }

  startPlaying() {
    this.state = 'playing';
    this.input.enabled = true;
    this.input.flush();
    this.ui.hideBanner();
    this.ui.toast(this.level.def.hint, 'info', 3600);
  }

  nextLevel() {
    if (this.levelIndex >= LEVELS.length - 1) return;
    this.ui.hideResult();
    this.loadLevel(this.levelIndex + 1, { restart: false });
  }

  retryLevel() {
    this.ui.hideResult();
    this.loadLevel(this.levelIndex, { restart: true });
  }

  retryAfterGameOver() {
    // Plus de vies : on repart du tout premier niveau, avec un score neuf.
    this.ui.hideResult();
    this.startRun(0);
  }

  quitToMenu() {
    this.state = 'idle';
    this.input.enabled = false;
    this.input.releaseAll();
    this.input.flush();
    this.ui.hideResult();
    this.ui.hidePause();
    this.ui.closeDom();
    this.ui.setCorruption(false);
    this.ui.showTitle();
    this.audio.setDucked(false);
    this.worldEl.innerHTML = '';
    this.level = null;
    this.player = null;
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.enabled = false;
    this.input.releaseAll();
    this.audio.setDucked(true);
    this.audio.play('pause');
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.enabled = true;
    this.input.flush();
    this.ui.hidePause();
    this.audio.setDucked(false);
    this.lastTime = performance.now();
    this.acc = 0;
  }

  restartLevel() {
    if (!this.level) return;
    this.ui.hidePause();
    this.ui.hideResult();
    this.loadLevel(this.levelIndex, { restart: true });
  }

  toggleInspector() {
    if (!this.level) return;
    this.ui.toggleDom();
  }

  /* =======================================================
     Boucle
     ======================================================= */
  frame(now) {
    if (!this.lastTime) this.lastTime = now;
    const delta = Math.min((now - this.lastTime) / 1000, MAX_DELTA);
    this.lastTime = now;

    if (['playing', 'intro', 'levelComplete', 'gameOver', 'victory'].includes(this.state)) {
      this.acc += delta;
      let steps = 0;
      while (this.acc >= FIXED_STEP && steps < 8) {
        this.update(FIXED_STEP);
        this.acc -= FIXED_STEP;
        steps += 1;
      }
      if (steps === 8) this.acc = 0;
    } else {
      this.acc = 0;
    }

    requestAnimationFrame(this.frame);
  }

  update(dt) {
    if (this.state === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) this.startPlaying();
      this.updateCamera(dt);
      return;
    }

    if (this.state === 'playing') {
      this.levelTime += dt;
      this.level.update(dt, this.player, this.difficulty);
      this.player.update(dt, this.input, this.level.solids, this.level.def.width);
      this.handleInteractions();
      this.updateCamera(dt);
      this.ui.updateHud(this.hudData());
      return;
    }

    if (this.state === 'levelComplete' || this.state === 'gameOver' || this.state === 'victory') {
      this.resultTimer -= dt;
      if (this.resultTimer <= 0 && !this.resultShown) {
        this.resultShown = true;
        this.ui.showResult(this.summary);
      }
      this.updateCamera(dt);
    }
  }

  /* =======================================================
     Interactions
     ======================================================= */
  handleInteractions() {
    const player = this.player;
    const level = this.level;

    // Boutons-interrupteurs
    if (player.grounded && player.ground?.type === 'button' && !player.ground.pressed) {
      const button = player.ground;
      const result = level.activateButton(button);
      if (result) {
        this.audio.play('button');
        window.setTimeout(() => this.audio.play('unlock'), 130);
        this.fx.burst(this.screenX(button.x + button.w / 2), button.y, {
          color: '#ff8aa5',
          count: 12,
          spread: 58,
        });
        this.ui.toast('Porte déverrouillée !', 'info');
      }
    }

    // Fragments
    const fragment = level.touchingFragment(player);
    if (fragment && level.collectFragment(fragment)) {
      const gained = Math.round(SCORE.fragment * this.difficulty.scoreMultiplier);
      this.score += gained;
      this.audio.play('collect');
      this.fx.burst(this.screenX(fragment.x), fragment.y, {
        color: '#67ffd2',
        count: 14,
        spread: 76,
      });
      this.fx.score(this.screenX(fragment.x), fragment.y - 18, `+${gained}`);

      if (level.collected >= level.required) {
        this.audio.play('unlock');
        this.ui.toast('Sortie </a> déverrouillée !', 'info', 2600);
      } else {
        this.ui.toast(`Fragment ${level.collected}/${level.required}`, 'info', 1100);
      }
    }

    // Checkpoints
    const checkpoint = level.touchingCheckpoint(player);
    if (checkpoint) {
      level.setCheckpoint(checkpoint);
      this.audio.play('checkpoint');
      this.fx.burst(this.screenX(checkpoint.x), checkpoint.y - 34, {
        color: '#6dffb0',
        count: 10,
        spread: 48,
      });
      this.ui.toast('Checkpoint activé', 'info', 1500);
    }

    // Ennemis
    const enemy = level.touchingEnemy(player);
    if (enemy) {
      const enemyTop = enemy.y - ENEMY.h;
      const stomping = player.vy > 0 && player.prevBottom <= enemyTop + 16;
      if (stomping) {
        level.stompEnemy(enemy);
        player.vy = -560;
        player.y = enemyTop - player.h - 2;
        player.grounded = false;
        player.ground = null;
        player.jumping = false;
        const gained = Math.round(SCORE.stomp * this.difficulty.scoreMultiplier);
        this.score += gained;
        this.audio.play('stomp');
        this.fx.burst(this.screenX(enemy.x), enemy.y, { color: '#ff7aa2', count: 12, spread: 62 });
        this.fx.score(this.screenX(enemy.x), enemy.y - 20, `+${gained}`);
      } else if (player.invincible <= 0) {
        this.damage('enemy', {
          respawn: false,
          knockback: player.x < enemy.x ? -1 : 1,
        });
      }
    }

    // Zones dangereuses
    const hazard = level.touchingHazard(player);
    if (hazard) {
      this.damage(hazard.type === 'flood' ? 'flood' : 'hazard', {
        respawn: true,
        resetFlood: hazard.type === 'flood',
      });
    }

    // Sortie
    const exit = level.touchingExit(player);
    if (exit) {
      if (exit.unlocked) {
        this.completeLevel();
      } else if (performance.now() - this.exitToastAt > 1400) {
        this.exitToastAt = performance.now();
        this.audio.play('select');
        this.ui.toast(
          `Il manque ${level.remainingFragments} fragment${level.remainingFragments > 1 ? 's' : ''}`,
          'warn'
        );
      }
    }

    // Inspecteur DOM
    const focus = level.getFocus(player);
    const focusId = focus?.id ?? null;
    if (focusId !== this.lastFocusId) {
      this.lastFocusId = focusId;
      this.ui.highlightDom(focusId);
    }
  }

  damage(reason, { respawn = true, knockback = 0, resetFlood = false } = {}) {
    if (this.state !== 'playing' || !this.player) return;
    if (this.player.invincible > 0) return;

    this.lives -= 1;
    this.damageTaken += 1;
    this.store.addStats({ deaths: 1 });
    this.audio.play('hurt');
    this.fx.flash('red');
    this.fx.shake();
    this.ui.updateHud(this.hudData());

    if (this.lives <= 0) {
      this.gameOver();
      return;
    }

    if (respawn) {
      this.player.reset(this.level.checkpoint);
      this.player.setInvincible(1.35);
      if (resetFlood) this.level.resetFlood();
      this.updateCamera(0, true);
      const message =
        reason === 'fall'
          ? 'Chute hors de la page… Retour au checkpoint.'
          : reason === 'flood'
            ? 'Le reset t\'a rattrapé. Remonte !'
            : 'Aïe. Retour au checkpoint.';
      this.ui.toast(message, 'danger', 2600);
    } else {
      this.player.hit(knockback);
      this.ui.toast('Un bug t\'a touché !', 'warn', 1800);
    }
  }

  /* =======================================================
     Fin de niveau / partie
     ======================================================= */
  completeLevel() {
    if (this.state !== 'playing') return;

    const timeBonus = Math.max(0, Math.round(SCORE.timeMax - this.levelTime * SCORE.timePenalty));
    const noDamage = this.damageTaken === 0 ? SCORE.noDamage : 0;
    const bonus = Math.round((SCORE.levelClear + timeBonus + noDamage) * this.difficulty.scoreMultiplier);

    this.score += bonus;
    this.totalTime += this.levelTime;
    this.lives = Math.min(SCORE.maxLives, this.lives + SCORE.lifeBonus);
    this.maxLives = Math.max(this.maxLives, this.lives);

    this.store.markLevelComplete(this.levelIndex);
    this.store.addStats({ fragments: this.level.collected });
    this.ui.updateSaveUI();

    this.player.setWin();
    this.input.enabled = false;
    this.input.releaseAll();
    this.audio.play('win');
    this.audio.setDucked(true);

    const isLast = this.levelIndex === LEVELS.length - 1;

    if (isLast) {
      this.state = 'victory';
      this.store.addStats({ wins: 1 });
      const isBest = this.finalizeRun();
      this.summary = {
        kind: 'victory',
        kicker: 'PAGE CONTRÔLÉE',
        title: 'Le pingouin a pris la page !',
        text: 'Chaque balise est redevenue un terrain de jeu. Le DOM t\'appartient, Pingu.',
        stats: [
          { label: 'SCORE FINAL', value: formatNumber(this.score), highlight: true },
          { label: 'TEMPS TOTAL', value: `${this.totalTime.toFixed(1)}s` },
          { label: 'VIES RESTANTES', value: String(this.lives) },
        ],
        actions: [
          { label: 'REJOUER', style: 'primary', onClick: () => this.startRun(0) },
          { label: 'MENU', style: 'ghost', onClick: () => this.quitToMenu() },
        ],
        foot: isBest ? '★ NOUVEAU RECORD PERSONNEL' : `Meilleur score : ${formatNumber(this.store.data.bestScore)}`,
      };
    } else {
      this.state = 'levelComplete';
      this.summary = {
        kind: 'level',
        kicker: 'SECTION LIBÉRÉE',
        title: this.level.def.name,
        text: `Tu contrôles cette partie du DOM. +${bonus} points de bonus.`,
        stats: [
          { label: 'SCORE', value: formatNumber(this.score), highlight: true },
          { label: 'TEMPS', value: `${this.levelTime.toFixed(1)}s` },
          { label: 'FRAGMENTS', value: `${this.level.collected}/${this.level.required}` },
        ],
        actions: [
          { label: 'NIVEAU SUIVANT', style: 'primary', onClick: () => this.nextLevel() },
          { label: 'REJOUER', onClick: () => this.retryLevel() },
          { label: 'MENU', style: 'ghost', onClick: () => this.quitToMenu() },
        ],
        foot: this.damageTaken === 0 ? 'Sans dégât · +250 de bonus' : `${this.lives} vie${this.lives > 1 ? 's' : ''} restante${this.lives > 1 ? 's' : ''}`,
      };
    }

    this.resultTimer = 1.15;
    this.resultShown = false;
    this.ui.updateHud(this.hudData());
  }

  gameOver() {
    if (this.state === 'gameOver') return;
    this.state = 'gameOver';
    this.input.enabled = false;
    this.input.releaseAll();
    this.player?.setLose();
    this.audio.play('lose');
    this.audio.setDucked(true);

    const isBest = this.finalizeRun();

    this.summary = {
      kind: 'gameover',
      kicker: 'GAME OVER',
      title: 'Le DOM a repris le dessus',
      text: `Tu as perdu toutes tes vies à la section ${this.levelIndex + 1}. Pingu repart du niveau 1.`,
      stats: [
        { label: 'SCORE', value: formatNumber(this.score), highlight: true },
        { label: 'SECTION', value: `${this.levelIndex + 1}/${LEVELS.length}` },
        { label: 'FRAGMENTS', value: `${this.level.collected}/${this.level.required}` },
      ],
      actions: [
        { label: 'REPARTIR DU NIVEAU 1', style: 'primary', onClick: () => this.retryAfterGameOver() },
        { label: 'MENU', style: 'ghost', onClick: () => this.quitToMenu() },
      ],
      foot: isBest ? '★ NOUVEAU RECORD PERSONNEL' : `Meilleur score : ${formatNumber(this.store.data.bestScore)}`,
    };

    this.resultTimer = 1.0;
    this.resultShown = false;
    this.ui.updateHud(this.hudData());
  }

  finalizeRun() {
    const previousBest = this.store.data.bestScore;
    const isBest = this.score > previousBest;
    if (isBest) this.store.recordBest(this.score);
    this.ui.updateSaveUI();
    return isBest;
  }

  /* =======================================================
     Données HUD / hooks
     ======================================================= */
  hudData() {
    const level = this.level;
    return {
      levelIndex: this.levelIndex,
      levelName: level?.def.name ?? '',
      score: this.score,
      lives: this.lives,
      maxLives: Math.max(this.maxLives, this.lives),
      fragments: level?.collected ?? 0,
      totalFragments: level?.required ?? 0,
      global: level ? ((this.levelIndex + level.progress) / TOTAL_LEVELS) * 100 : 0,
      flood: level?.floodActive ?? false,
    };
  }

  levelHooks() {
    return {
      onTrap: () => {
        this.audio.play('land');
        this.ui.toast('La trappe <details> s\'ouvre !', 'warn', 1400);
      },
      onFloodStart: () => {
        this.audio.play('flood');
        this.ui.toast('Le reset monte. Grimpe !', 'danger', 3000);
      },
    };
  }

  playerHooks() {
    return {
      onJump: () => this.audio.play('jump'),
      onLand: () => {
        if (!this.player) return;
        this.audio.play('land');
        this.fx.dust(
          this.screenX(this.player.x + this.player.w / 2),
          this.player.y + this.player.h
        );
      },
      onFall: () => this.damage('fall', { respawn: true }),
    };
  }

  /* =======================================================
     Debug / démo
     ======================================================= */
  debugCollectAll() {
    if (!this.level) return;
    for (const fragment of this.level.fragments) {
      if (!fragment.collected) {
        this.level.collectFragment(fragment);
        this.score += SCORE.fragment;
      }
    }
    this.ui.updateHud(this.hudData());
  }

  debugComplete() {
    if (this.state === 'playing') this.completeLevel();
  }

  debugNext() {
    if (this.levelIndex < LEVELS.length - 1) this.nextLevel();
  }

  debugDamage() {
    if (!this.player) return;
    this.player.invincible = 0;
    this.damage('debug', { respawn: true });
  }
}
