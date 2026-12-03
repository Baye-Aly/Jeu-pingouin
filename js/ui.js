/* =========================================================
   Interface : écrans, HUD, menus, dialogues, inspecteur DOM
   ========================================================= */

import { LEVELS } from './levels.js';
import { clamp } from './physics.js';

const KIND_LABELS = {
  platform: 'Plateforme HTML',
  button: 'Interrupteur',
  door: 'Porte',
  fragment: 'Fragment de DOM',
  hazard: 'Zone d\'erreur',
  enemy: 'Bug',
  checkpoint: 'Checkpoint',
  exit: 'Sortie',
  flood: 'Reset de page',
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const formatNumber = (value) => new Intl.NumberFormat('fr-FR').format(Math.round(value));

const byId = (id) => document.getElementById(id);

export class UI {
  constructor({ store, audio }) {
    this.store = store;
    this.audio = audio;
    this.handlers = {};
    this.currentScreen = 'title';
    this.hudCache = {};
    this.domLines = new Map();
    this.domMeta = new Map();
    this.lastHighlightId = null;
    this.bannerToken = 0;
    this.toastTimer = 0;
    this.scoreBumpTimer = 0;
    this.confirmResolve = null;
    this.pauseSuppressClose = false;
    this.forceTouch = false;
    this.initialized = false;

    this.cacheRefs();
    this.initSnow();
    this.initGlyphs();
    this.bindEvents();
    this.bindSettings();
    this.syncSettings();
    this.updateSaveUI();
    this.showTitle();
    this.initialized = true;
  }

  setHandlers(handlers) {
    this.handlers = handlers;
  }

  cacheRefs() {
    this.refs = {
      app: byId('app'),
      screenTitle: byId('screen-title'),
      screenLevels: byId('screen-levels'),
      screenGame: byId('screen-game'),
      snow: byId('snow-layer'),
      btnPlay: byId('btn-play'),
      btnLevels: byId('btn-levels'),
      btnHow: byId('btn-how'),
      btnSettingsTitle: byId('btn-settings-title'),
      diffButtons: [...document.querySelectorAll('.diff-btn')],
      bestScore: byId('best-score'),
      btnLevelsBack: byId('btn-levels-back'),
      btnLevelsPlay: byId('btn-levels-play'),
      levelGrid: byId('level-grid'),
      levelsControl: byId('levels-control'),

      hud: byId('game-hud'),
      btnPause: byId('btn-pause'),
      hudLevelNum: byId('hud-level-num'),
      hudLevelName: byId('hud-level-name'),
      hudProgress: byId('hud-progress'),
      hudFragments: byId('hud-fragments'),
      hudScore: byId('hud-score'),
      hudScoreWrap: document.querySelector('.hud-score'),
      hudLives: byId('hud-lives'),
      btnDom: byId('btn-dom'),
      btnSound: byId('btn-sound'),
      globalBar: byId('global-progress-bar'),

      stageViewport: byId('stage-viewport'),
      stage: byId('stage'),
      world: byId('world'),
      worldBg: byId('world-bg'),
      bgFar: document.querySelector('.bg-mountains--far'),
      bgNear: document.querySelector('.bg-mountains--near'),
      bgGlyphs: byId('bg-glyphs'),
      stageFx: byId('stage-fx'),
      stageFlash: byId('stage-flash'),
      touchControls: byId('touch-controls'),

      banner: byId('level-banner'),
      bannerEyebrow: byId('banner-eyebrow'),
      bannerTitle: byId('banner-title'),
      bannerHint: byId('banner-hint'),
      toast: byId('game-toast'),
      corruption: byId('corruption-badge'),

      domPanel: byId('dom-panel'),
      domTree: byId('dom-tree'),
      domCurrent: byId('dom-current'),
      btnDomClose: byId('btn-dom-close'),

      resultOverlay: byId('result-overlay'),
      resultCard: byId('result-card'),
      resultKicker: byId('result-kicker'),
      resultTitle: byId('result-title'),
      resultText: byId('result-text'),
      resultStats: byId('result-stats'),
      resultActions: byId('result-actions'),
      resultFoot: byId('result-foot'),

      rotateHint: byId('rotate-hint'),
      btnRotateDismiss: byId('btn-rotate-dismiss'),

      dialogSettings: byId('dialog-settings'),
      dialogPause: byId('dialog-pause'),
      dialogHow: byId('dialog-how'),
      dialogConfirm: byId('dialog-confirm'),
      confirmTitle: byId('confirm-title'),
      confirmText: byId('confirm-text'),
      confirmCancel: byId('confirm-cancel'),
      confirmOk: byId('confirm-ok'),

      optMusic: byId('opt-music'),
      optMusicVolume: byId('opt-music-volume'),
      outMusicVolume: byId('out-music-volume'),
      optSfx: byId('opt-sfx'),
      optSfxVolume: byId('opt-sfx-volume'),
      outSfxVolume: byId('out-sfx-volume'),
      optMotion: byId('opt-motion'),
      optTouch: byId('opt-touch'),
      btnResetProgress: byId('btn-reset-progress'),

      srLive: byId('sr-live'),
    };
  }

  /* =======================================================
     Écrans
     ======================================================= */
  showScreen(name) {
    const map = {
      title: this.refs.screenTitle,
      levels: this.refs.screenLevels,
      game: this.refs.screenGame,
    };

    for (const [key, el] of Object.entries(map)) {
      if (key === name) continue;
      el.classList.remove('is-active');
      el.hidden = true;
    }

    const target = map[name];
    target.hidden = false;
    void target.offsetWidth;
    target.classList.add('is-active');
    this.currentScreen = name;
    this.refs.app.dataset.screen = name;

    if (name === 'game') {
      document.activeElement?.blur?.();
      this.refs.stageViewport.focus({ preventScroll: true });
    } else if (name === 'title') {
      window.setTimeout(() => this.refs.btnPlay.focus({ preventScroll: true }), 80);
    } else if (name === 'levels') {
      window.setTimeout(() => {
        const first = this.refs.levelGrid.querySelector('.level-card:not(:disabled)');
        first?.focus({ preventScroll: true });
      }, 80);
    }
  }

  showTitle() {
    this.hidePause();
    this.hideResult();
    this.closeDom();
    this.setCorruption(false);
    this.showScreen('title');
    this.updateSaveUI();
    this.audio.setDucked(false);
  }

  showLevels() {
    this.showScreen('levels');
    this.updateSaveUI();
    this.audio.play('select');
  }

  showGame() {
    this.showScreen('game');
    this.updateTouchControls();
  }

  /* =======================================================
     Préparation du niveau
     ======================================================= */
  prepareGame(level) {
    this.refs.hudLevelNum.textContent = String(level.def.id).padStart(2, '0');
    this.refs.hudLevelName.textContent = level.def.name;
    this.refs.hudProgress.max = Math.max(1, level.required);
    this.refs.hudProgress.value = 0;
    this.refs.hudFragments.textContent = `0/${level.required}`;
    this.hudCache = {};
    this.buildInspector(level);
    this.setCorruption(level.def.id === LEVELS.length);
    this.hideResult();
    this.hidePause();
    this.closeDom();
    this.updateTouchControls();
  }

  showBanner(def) {
    this.bannerToken += 1;
    this.refs.bannerEyebrow.textContent = `NIVEAU ${String(def.id).padStart(2, '0')}`;
    this.refs.bannerTitle.textContent = def.name;
    this.refs.bannerHint.innerHTML = def.hint;
    this.refs.banner.hidden = false;
    this.refs.banner.classList.remove('is-out');
  }

  hideBanner() {
    if (this.refs.banner.hidden) return;
    const token = ++this.bannerToken;
    this.refs.banner.classList.add('is-out');
    window.setTimeout(() => {
      if (token !== this.bannerToken) return;
      this.refs.banner.hidden = true;
      this.refs.banner.classList.remove('is-out');
    }, 430);
  }

  setCorruption(active) {
    this.refs.corruption.hidden = !active;
  }

  /* =======================================================
     HUD
     ======================================================= */
  updateHud(data) {
    const cache = this.hudCache;

    if (cache.levelIndex !== data.levelIndex) {
      this.refs.hudLevelNum.textContent = String(data.levelIndex + 1).padStart(2, '0');
      this.refs.hudLevelName.textContent = data.levelName;
      cache.levelIndex = data.levelIndex;
    }

    if (cache.fragments !== data.fragments || cache.totalFragments !== data.totalFragments) {
      this.refs.hudProgress.max = Math.max(1, data.totalFragments);
      this.refs.hudProgress.value = data.fragments;
      this.refs.hudFragments.textContent = `${data.fragments}/${data.totalFragments}`;
      cache.fragments = data.fragments;
      cache.totalFragments = data.totalFragments;
    }

    if (cache.score !== data.score) {
      this.refs.hudScore.textContent = formatNumber(data.score);
      this.refs.hudScoreWrap.classList.remove('is-bump');
      void this.refs.hudScoreWrap.offsetWidth;
      this.refs.hudScoreWrap.classList.add('is-bump');
      window.clearTimeout(this.scoreBumpTimer);
      this.scoreBumpTimer = window.setTimeout(
        () => this.refs.hudScoreWrap.classList.remove('is-bump'),
        320
      );
      cache.score = data.score;
    }

    if (cache.lives !== data.lives || cache.maxLives !== data.maxLives) {
      this.renderLives(data, cache.lives);
      cache.lives = data.lives;
      cache.maxLives = data.maxLives;
    }

    const global = clamp(data.global || 0, 0, 100);
    if (Math.abs((cache.global || 0) - global) > 0.15) {
      this.refs.globalBar.style.width = `${global.toFixed(2)}%`;
      cache.global = global;
    }
  }

  renderLives(data, previousLives) {
    const total = Math.max(data.maxLives, data.lives, 1);
    const justLost = typeof previousLives === 'number' && data.lives < previousLives;
    let html = '';
    for (let i = 0; i < total; i += 1) {
      const lost = i >= data.lives;
      const hit = justLost && i === data.lives ? ' is-hit' : '';
      html += `<span class="heart${lost ? ' is-lost' : ''}${hit}" aria-hidden="true">♥</span>`;
    }
    this.refs.hudLives.innerHTML = html;
    this.refs.hudLives.setAttribute(
      'aria-label',
      `${data.lives} vie${data.lives > 1 ? 's' : ''} restante${data.lives > 1 ? 's' : ''}`
    );
  }

  /* =======================================================
     Toast / résultats
     ======================================================= */
  toast(message, type = 'info', duration = 2200) {
    const el = this.refs.toast;
    window.clearTimeout(this.toastTimer);
    el.textContent = message;
    el.classList.remove('is-warn', 'is-danger');
    if (type === 'warn') el.classList.add('is-warn');
    if (type === 'danger') el.classList.add('is-danger');
    el.classList.add('is-visible');
    this.refs.srLive.textContent = message;
    this.toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), duration);
  }

  showResult(summary) {
    const overlay = this.refs.resultOverlay;
    overlay.className = `result ${summary.kind === 'gameover' ? 'result--fail' : 'result--win'}`;
    overlay.hidden = false;
    this.refs.resultKicker.textContent = summary.kicker;
    this.refs.resultTitle.textContent = summary.title;
    this.refs.resultText.textContent = summary.text;

    this.refs.resultStats.innerHTML = '';
    for (const stat of summary.stats || []) {
      const el = document.createElement('div');
      el.className = `result-stat${stat.highlight ? ' result-stat--gold' : ''}`;
      const label = document.createElement('span');
      label.className = 'result-stat__label';
      label.textContent = stat.label;
      const value = document.createElement('span');
      value.className = 'result-stat__value';
      value.textContent = stat.value;
      el.append(label, value);
      this.refs.resultStats.appendChild(el);
    }

    this.refs.resultActions.innerHTML = '';
    let primary = null;
    for (const action of summary.actions || []) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn${action.style === 'primary' ? ' btn--primary' : action.style === 'ghost' ? ' btn--ghost' : ''}`;
      btn.textContent = action.label;
      btn.addEventListener('click', () => {
        this.audio.play('select');
        action.onClick?.();
      });
      this.refs.resultActions.appendChild(btn);
      if (action.style === 'primary' && !primary) primary = btn;
    }

    this.refs.resultFoot.textContent = summary.foot || '';

    window.setTimeout(() => {
      (primary || this.refs.resultActions.querySelector('button'))?.focus({ preventScroll: true });
    }, 120);

    this.refs.srLive.textContent = `${summary.kicker}. ${summary.title}.`;
  }

  hideResult() {
    this.refs.resultOverlay.hidden = true;
  }

  /* =======================================================
     Dialogues
     ======================================================= */
  showPause() {
    if (this.refs.dialogPause.open) return;
    this.pauseSuppressClose = false;
    this.refs.dialogPause.showModal();
    window.setTimeout(() => {
      this.refs.dialogPause.querySelector('[data-pause-action="resume"]')?.focus();
    }, 60);
  }

  hidePause() {
    const dialog = this.refs.dialogPause;
    if (!dialog.open) return;
    this.pauseSuppressClose = true;
    dialog.close();
  }

  openSettings() {
    this.syncSettings();
    if (!this.refs.dialogSettings.open) this.refs.dialogSettings.showModal();
    this.audio.play('select');
  }

  openHow() {
    if (!this.refs.dialogHow.open) this.refs.dialogHow.showModal();
    this.audio.play('select');
  }

  confirm(title, text) {
    return new Promise((resolve) => {
      if (this.confirmResolve) {
        const previous = this.confirmResolve;
        this.confirmResolve = null;
        previous(false);
      }
      this.confirmResolve = resolve;
      this.refs.confirmTitle.textContent = title;
      this.refs.confirmText.textContent = text;
      this.refs.dialogConfirm.returnValue = '';
      this.refs.dialogConfirm.showModal();
    });
  }

  /* =======================================================
     Sauvegarde / menus
     ======================================================= */
  updateSaveUI() {
    this.refs.bestScore.textContent = formatNumber(this.store.data.bestScore);
    for (const btn of this.refs.diffButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.difficulty === this.store.data.difficulty));
    }
    this.refs.levelsControl.textContent = `${this.store.controlPercent}%`;
    this.renderLevels();
    this.updateSoundIcon();
  }

  renderLevels() {
    const grid = this.refs.levelGrid;
    if (!grid) return;
    grid.innerHTML = '';
    const save = this.store.data;

    LEVELS.forEach((level, index) => {
      const unlocked = index < save.unlocked;
      const completed = save.completed.includes(index);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      card.dataset.level = String(index);
      card.disabled = !unlocked;
      card.setAttribute('aria-label', `Niveau ${level.id} : ${level.name}${completed ? ' (terminé)' : unlocked ? '' : ' (verrouillé)'}`);

      const tags = [...new Set(level.platforms.map((p) => p.tag))];
      if (level.buttons.length) tags.push('button');
      if (level.fragments.length) tags.push('span');
      if (level.hazards.some((h) => h.variant === 'form')) tags.push('form');
      if (level.flood) tags.push('html');

      const uniqueTags = [...new Set(tags)].slice(0, 4);

      card.innerHTML = `
        <span class="level-card__top">
          <span class="level-card__num">NIVEAU ${String(level.id).padStart(2, '0')}</span>
          <span class="level-card__state">${completed ? 'TERMINÉ' : unlocked ? 'À JOUER' : 'VERROUILLÉ'}</span>
        </span>
        <span class="level-card__name">${escapeHtml(level.name)}</span>
        <span class="level-card__sub">${level.subtitle}</span>
        <span class="level-card__tags">${uniqueTags
          .map((tag) => `<span class="level-card__tag">&lt;${escapeHtml(tag)}&gt;</span>`)
          .join('')}</span>
        ${completed ? '<span class="level-card__check" aria-hidden="true">✓</span>' : ''}
      `;

      if (unlocked) {
        card.addEventListener('click', () => {
          this.audio.play('select');
          this.handlers.onSelectLevel?.(index);
        });
      }

      grid.appendChild(card);
    });
  }

  /* =======================================================
     Inspecteur DOM
     ======================================================= */
  buildInspector(level) {
    const lines = level.describeDom();
    const fragment = document.createDocumentFragment();
    this.domLines.clear();
    this.domMeta.clear();
    this.lastHighlightId = null;

    for (const line of lines) {
      const isRoot = line.kind === 'root';
      const el = document.createElement('span');
      el.className = `dom-line ${isRoot ? 'dom-line--root' : 'dom-line--entity'}`;
      el.dataset.id = line.id;

      const indent = '  '.repeat(line.depth);
      const attrs = line.attrs
        ? ` <span class="dom-attr">${escapeHtml(line.attrs)}</span>`
        : '';
      const text = line.text ? `<span class="dom-str">${escapeHtml(line.text)}</span>` : '';

      if (isRoot) {
        el.innerHTML = `${indent}&lt;<span class="dom-tag">${escapeHtml(line.tag)}</span>${attrs}&gt;`;
      } else {
        el.innerHTML = `${indent}&lt;<span class="dom-tag">${escapeHtml(line.tag)}</span>${attrs}&gt;${text}&lt;/<span class="dom-tag">${escapeHtml(line.tag)}</span>&gt;`;
        this.domLines.set(line.id, el);
        this.domMeta.set(line.id, { tag: line.tag, kind: line.kind });
      }

      fragment.appendChild(el);
    }

    const closing = document.createElement('span');
    closing.className = 'dom-line dom-line--root';
    closing.textContent = '</div>';
    fragment.appendChild(closing);

    this.refs.domTree.innerHTML = '';
    this.refs.domTree.appendChild(fragment);
    this.highlightDom(null);
  }

  highlightDom(id) {
    for (const line of this.domLines.values()) line.classList.remove('dom-line--active');

    if (id && this.domLines.has(id)) {
      const line = this.domLines.get(id);
      line.classList.add('dom-line--active');
      if (!this.refs.domPanel.hidden) {
        line.scrollIntoView({ block: 'nearest' });
      }
      const meta = this.domMeta.get(id);
      const label = KIND_LABELS[meta.kind] || 'Élément';
      this.refs.domCurrent.innerHTML = `<span class="dom-current-tag">&lt;${escapeHtml(meta.tag)}&gt;</span> ${escapeHtml(label)}`;
    } else {
      this.refs.domCurrent.innerHTML =
        '<span class="dom-panel__hint">Le jeu tourne sur de vrais éléments HTML.</span>';
    }

    this.lastHighlightId = id;
  }

  toggleDom() {
    if (this.refs.domPanel.hidden) {
      this.refs.domPanel.hidden = false;
      this.refs.btnDom.setAttribute('aria-pressed', 'true');
      document.body.classList.add('dom-mode');
      this.highlightDom(this.lastHighlightId);
      this.audio.play('select');
    } else {
      this.closeDom();
    }
  }

  closeDom() {
    this.refs.domPanel.hidden = true;
    this.refs.btnDom.setAttribute('aria-pressed', 'false');
    document.body.classList.remove('dom-mode');
  }

  /* =======================================================
     Paramètres
     ======================================================= */
  syncSettings() {
    const settings = this.store.data.settings;
    this.refs.optMusic.checked = settings.music;
    this.refs.optSfx.checked = settings.sfx;
    this.refs.optMotion.checked = settings.reducedMotion;
    this.refs.optTouch.checked = settings.touchControls;

    this.refs.optMusicVolume.value = String(settings.musicVolume);
    this.refs.optSfxVolume.value = String(settings.sfxVolume);
    this.refs.outMusicVolume.textContent = `${settings.musicVolume}%`;
    this.refs.outSfxVolume.textContent = `${settings.sfxVolume}%`;

    document.body.classList.toggle('reduce-motion', settings.reducedMotion);
    this.updateSoundIcon();
    this.updateTouchControls();
  }

  applySettings() {
    document.body.classList.toggle('reduce-motion', this.store.data.settings.reducedMotion);
    this.audio.applySettings(this.store.data.settings);
    this.updateSoundIcon();
    this.updateTouchControls();
  }

  afterSettingsChange() {
    this.audio.applySettings(this.store.data.settings);
    this.audio.play('select');
    document.body.classList.toggle('reduce-motion', this.store.data.settings.reducedMotion);
    this.updateSoundIcon();
    this.updateTouchControls();
  }

  updateSoundIcon() {
    const settings = this.store.data.settings;
    const muted = settings.muted || (!settings.music && !settings.sfx);
    this.refs.btnSound.classList.toggle('is-muted', muted);
    this.refs.btnSound.setAttribute('aria-label', muted ? 'Activer le son' : 'Couper le son');
  }

  isTouchDevice() {
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints || 0) > 0 ||
      'ontouchstart' in window
    );
  }

  updateTouchControls() {
    const show = this.store.data.settings.touchControls && (this.isTouchDevice() || this.forceTouch);
    this.refs.touchControls.hidden = !show;
  }

  maybeShowRotateHint() {
    if (!this.isTouchDevice() && !this.forceTouch) return;
    if (window.innerHeight <= window.innerWidth) return;
    if (this.refs.rotateHint.dataset.dismissed === '1') return;
    try {
      if (window.sessionStorage.getItem('pingu-rotate-dismissed') === '1') return;
    } catch {
      /* stockage de session indisponible */
    }
    this.refs.rotateHint.hidden = false;
    window.setTimeout(() => {
      if (!this.refs.rotateHint.hidden) this.dismissRotateHint();
    }, 6000);
  }

  dismissRotateHint() {
    this.refs.rotateHint.hidden = true;
    this.refs.rotateHint.dataset.dismissed = '1';
    try {
      window.sessionStorage.setItem('pingu-rotate-dismissed', '1');
    } catch {
      /* ignore */
    }
  }

  /* =======================================================
     Événements
     ======================================================= */
  bindEvents() {
    this.refs.btnPlay.addEventListener('click', () => {
      this.audio.play('select');
      this.handlers.onPlay?.();
    });

    this.refs.btnLevels.addEventListener('click', () => this.showLevels());
    this.refs.btnLevelsBack.addEventListener('click', () => this.showTitle());
    this.refs.btnLevelsPlay.addEventListener('click', () => {
      this.audio.play('select');
      this.handlers.onContinue?.();
    });

    this.refs.btnHow.addEventListener('click', () => this.openHow());
    this.refs.btnSettingsTitle.addEventListener('click', () => this.openSettings());

    for (const btn of this.refs.diffButtons) {
      btn.addEventListener('click', () => {
        const difficulty = btn.dataset.difficulty;
        if (!difficulty) return;
        this.store.update((save) => {
          save.difficulty = difficulty;
        });
        this.updateSaveUI();
        this.audio.play('select');
      });
    }

    this.refs.btnPause.addEventListener('click', () => this.handlers.onPause?.());
    this.refs.btnDom.addEventListener('click', () => this.toggleDom());
    this.refs.btnDomClose.addEventListener('click', () => this.closeDom());
    this.refs.btnSound.addEventListener('click', () => this.handlers.onMuteToggle?.());

    for (const btn of document.querySelectorAll('[data-pause-action]')) {
      btn.addEventListener('click', () => {
        const action = btn.dataset.pauseAction;
        if (action === 'resume') {
          this.hidePause();
          this.handlers.onResume?.();
        } else if (action === 'restart') {
          this.hidePause();
          this.handlers.onRestart?.();
        } else if (action === 'settings') {
          this.openSettings();
        } else if (action === 'quit') {
          this.hidePause();
          this.handlers.onQuit?.();
        }
      });
    }

    this.refs.dialogPause.addEventListener('close', () => {
      if (this.pauseSuppressClose) {
        this.pauseSuppressClose = false;
        return;
      }
      this.handlers.onResume?.();
    });

    this.refs.btnRotateDismiss.addEventListener('click', () => this.dismissRotateHint());

    this.refs.confirmOk.addEventListener('click', () => this.refs.dialogConfirm.close('ok'));
    this.refs.confirmCancel.addEventListener('click', () => this.refs.dialogConfirm.close('cancel'));
    this.refs.dialogConfirm.addEventListener('close', () => {
      if (!this.confirmResolve) return;
      const resolve = this.confirmResolve;
      this.confirmResolve = null;
      resolve(this.refs.dialogConfirm.returnValue === 'ok');
    });

    this.refs.resultOverlay.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const focusables = [
        ...this.refs.resultOverlay.querySelectorAll('button:not([disabled])'),
      ];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    this.refs.btnResetProgress.addEventListener('click', async () => {
      const confirmed = await this.confirm(
        'Réinitialiser la progression ?',
        'Le meilleur score, les niveaux débloqués et les réglages seront effacés. Cette action est définitive.'
      );
      if (!confirmed) return;
      this.store.reset();
      this.syncSettings();
      this.applySettings();
      this.updateSaveUI();
      this.refs.dialogSettings.close();
      this.handlers.onProgressReset?.();
    });
  }

  bindSettings() {
    const {
      optMusic,
      optSfx,
      optMotion,
      optTouch,
      optMusicVolume,
      optSfxVolume,
      outMusicVolume,
      outSfxVolume,
    } = this.refs;

    optMusic.addEventListener('change', () => {
      this.store.update((save) => {
        save.settings.music = optMusic.checked;
        if (optMusic.checked) save.settings.muted = false;
      });
      if (optMusic.checked) this.audio.unlock();
      this.afterSettingsChange();
    });

    optSfx.addEventListener('change', () => {
      this.store.update((save) => {
        save.settings.sfx = optSfx.checked;
        if (optSfx.checked) save.settings.muted = false;
      });
      this.afterSettingsChange();
    });

    const bindVolume = (input, output, key) => {
      const apply = () => {
        const value = Number(input.value);
        output.textContent = `${value}%`;
        this.store.data.settings[key] = value;
        this.audio.applySettings(this.store.data.settings);
      };
      input.addEventListener('input', apply);
      input.addEventListener('change', () => {
        apply();
        this.store.persist();
      });
    };

    bindVolume(optMusicVolume, outMusicVolume, 'musicVolume');
    bindVolume(optSfxVolume, outSfxVolume, 'sfxVolume');

    optMotion.addEventListener('change', () => {
      this.store.update((save) => {
        save.settings.reducedMotion = optMotion.checked;
      });
      this.afterSettingsChange();
    });

    optTouch.addEventListener('change', () => {
      this.store.update((save) => {
        save.settings.touchControls = optTouch.checked;
      });
      this.updateTouchControls();
      this.audio.play('select');
    });
  }

  /* =======================================================
     Décor
     ======================================================= */
  initSnow() {
    const glyphs = ['❄', '·', '•'];
    for (let i = 0; i < 46; i += 1) {
      const flake = document.createElement('span');
      flake.className = 'snowflake';
      flake.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      flake.style.setProperty('--size', `${(2 + Math.random() * 4).toFixed(1)}px`);
      flake.style.setProperty('--duration', `${(11 + Math.random() * 13).toFixed(1)}s`);
      flake.style.setProperty('--delay', `${(-Math.random() * 22).toFixed(1)}s`);
      flake.style.setProperty('--drift', `${((Math.random() - 0.5) * 120).toFixed(1)}px`);
      flake.style.setProperty('--opacity', (0.25 + Math.random() * 0.55).toFixed(2));
      if (Math.random() > 0.82) {
        flake.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        flake.style.background = 'transparent';
        flake.style.boxShadow = 'none';
        flake.style.fontSize = `${(5 + Math.random() * 6).toFixed(1)}px`;
        flake.style.color = 'rgba(235,252,255,0.75)';
      }
      this.refs.snow.appendChild(flake);
    }
  }

  initGlyphs() {
    const glyphs = ['</>', '{ }', '<div>', '#', ';', '[]', '&&', '()', '<p>', '<td>', '=>', '404'];
    for (let i = 0; i < 16; i += 1) {
      const glyph = document.createElement('span');
      glyph.className = 'bg-glyph';
      glyph.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      glyph.style.left = `${(Math.random() * 96).toFixed(1)}%`;
      glyph.style.top = `${(8 + Math.random() * 78).toFixed(1)}%`;
      glyph.style.setProperty('--size', `${(10 + Math.random() * 26).toFixed(1)}px`);
      glyph.style.setProperty('--duration', `${(12 + Math.random() * 18).toFixed(1)}s`);
      glyph.style.setProperty('--delay', `${(-Math.random() * 20).toFixed(1)}s`);
      this.refs.bgGlyphs.appendChild(glyph);
    }
  }
}
