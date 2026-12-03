/* =========================================================
   Effets visuels : particules, poussière, score flottant,
   flash, tremblement de caméra.
   ========================================================= */

export class FX {
  constructor(layer, flashEl, stageEl) {
    this.layer = layer;
    this.flashEl = flashEl;
    this.stageEl = stageEl;
    this.maxParticles = 80;
  }

  spawn(className, x, y, vars, life) {
    if (this.layer.childElementCount > this.maxParticles) return;
    const el = document.createElement('span');
    el.className = className;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    for (const [key, value] of Object.entries(vars)) {
      el.style.setProperty(key, value);
    }
    this.layer.appendChild(el);
    window.setTimeout(() => el.remove(), life);
  }

  burst(x, y, { color = '#67ffd2', count = 10, size = 6, spread = 70 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = spread * (0.35 + Math.random() * 0.65);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 18;
      const s = size * (0.55 + Math.random() * 0.8);
      this.spawn(
        'fx-particle',
        x,
        y,
        {
          '--dx': `${dx.toFixed(1)}px`,
          '--dy': `${dy.toFixed(1)}px`,
          '--s': `${s.toFixed(1)}px`,
          '--c': color,
          '--d': `${(0.45 + Math.random() * 0.35).toFixed(2)}s`,
        },
        900
      );
    }
  }

  dust(x, y) {
    for (let i = 0; i < 5; i += 1) {
      const dx = (Math.random() - 0.5) * 34;
      this.spawn(
        'fx-dust',
        x + (Math.random() - 0.5) * 18,
        y - 2,
        { '--dx': `${dx.toFixed(1)}px` },
        520
      );
    }
  }

  score(x, y, text) {
    const el = document.createElement('span');
    el.className = 'fx-score';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.textContent = text;
    this.layer.appendChild(el);
    window.setTimeout(() => el.remove(), 950);
  }

  flash(kind = 'red') {
    if (!this.flashEl) return;
    this.flashEl.classList.remove('is-on', 'is-heal');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add(kind === 'heal' ? 'is-heal' : 'is-on');
    window.setTimeout(() => this.flashEl.classList.remove('is-on', 'is-heal'), 700);
  }

  shake() {
    if (!this.stageEl) return;
    this.stageEl.classList.remove('is-shaking');
    void this.stageEl.offsetWidth;
    this.stageEl.classList.add('is-shaking');
    window.setTimeout(() => this.stageEl.classList.remove('is-shaking'), 380);
  }
}
