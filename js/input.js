/* =========================================================
   Entrées clavier + tactile
   ========================================================= */

const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  KeyZ: 'jump',
  Space: 'jump',
};

const GAME_KEYS = new Set(Object.keys(KEY_MAP));

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.enabled = false;
    this.pointerActions = new Map();
    this.touchRoot = null;
    this.bound = false;
  }

  bind(touchRoot = null) {
    if (this.bound) return;
    this.bound = true;
    this.touchRoot = touchRoot;

    window.addEventListener('keydown', (event) => {
      if (!this.enabled) return;
      const action = KEY_MAP[event.code];
      if (!action) return;
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      this.press(action);
    });

    window.addEventListener('keyup', (event) => {
      const action = KEY_MAP[event.code];
      if (!action) return;
      if (this.enabled) event.preventDefault();
      this.release(action);
    });

    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });

    if (touchRoot) this.bindTouch(touchRoot);
  }

  bindTouch(root) {
    const buttons = root.querySelectorAll('[data-move]');

    const start = (event) => {
      const btn = event.currentTarget;
      const action = btn.dataset.move;
      if (!action) return;
      event.preventDefault();
      try {
        btn.setPointerCapture?.(event.pointerId);
      } catch {
        /* capture indisponible (ex. événement synthétique) */
      }
      this.pointerActions.set(event.pointerId, { action, btn });
      btn.classList.add('is-held');
      this.press(action);
    };

    const end = (event) => {
      const entry = this.pointerActions.get(event.pointerId);
      if (!entry) return;
      this.pointerActions.delete(event.pointerId);
      entry.btn.classList.remove('is-held');
      this.release(entry.action);
    };

    for (const btn of buttons) {
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointercancel', end);
      btn.addEventListener('lostpointercapture', end);
      btn.addEventListener('contextmenu', (event) => event.preventDefault());
    }
  }

  press(action) {
    if (!this.down.has(action)) this.pressed.add(action);
    this.down.add(action);
  }

  release(action) {
    this.down.delete(action);
  }

  releaseAll() {
    this.down.clear();
    this.pressed.clear();
    for (const entry of this.pointerActions.values()) {
      entry.btn.classList.remove('is-held');
    }
    this.pointerActions.clear();
  }

  isDown(action) {
    return this.down.has(action);
  }

  /** Consomme un appui (edge) — un seul saut par pression. */
  consume(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  flush() {
    this.pressed.clear();
  }

  get axis() {
    return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
  }
}

export { GAME_KEYS };
