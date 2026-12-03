/* =========================================================
   Pingu — état, physique, collisions et animations
   ========================================================= */

import { PHYSICS, PLAYER } from './config.js';
import { approach, clamp, resolveX, resolveY } from './physics.js';

const PINGU_MARKUP = `
  <div class="pingu__flip">
    <div class="pingu__art">
      <div class="pingu__shadow"></div>
      <div class="pingu__body">
        <div class="pingu__belly"></div>
        <div class="pingu__eye pingu__eye--l"><i></i></div>
        <div class="pingu__eye pingu__eye--r"><i></i></div>
        <div class="pingu__beak"></div>
        <div class="pingu__scarf"><i></i></div>
        <div class="pingu__wing pingu__wing--l"></div>
        <div class="pingu__wing pingu__wing--r"></div>
        <div class="pingu__foot pingu__foot--l"></div>
        <div class="pingu__foot pingu__foot--r"></div>
      </div>
    </div>
  </div>
`;

export class Player {
  constructor(worldEl, spawn, hooks = {}) {
    this.el = document.createElement('div');
    this.el.className = 'pingu';
    this.el.dataset.state = 'idle';
    this.el.dataset.face = 'right';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = PINGU_MARKUP;
    worldEl.appendChild(this.el);

    this.hooks = hooks;
    this.w = PLAYER.w;
    this.h = PLAYER.h;
    this.offsetX = (PLAYER.visualW - PLAYER.w) / 2;
    this.offsetY = PLAYER.visualH - PLAYER.h;

    this.reset(spawn);
  }

  reset(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.prevBottom = this.y + this.h;
    this.grounded = false;
    this.ground = null;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumping = false;
    this.facing = 'right';
    this.invincible = 0;
    this.hurtTimer = 0;
    this.win = false;
    this.fell = false;
    this.state = 'idle';
    this.lastFacing = 'right';
    this.lastInvincible = false;
    this.el.classList.remove('is-invincible');
    this.el.dataset.face = 'right';
    this.sync();
  }

  update(dt, input, solids, worldWidth) {
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.invincible = Math.max(0, this.invincible - dt);

    if (this.win) {
      this.sync();
      return;
    }

    const axis = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const targetSpeed = axis * PHYSICS.moveSpeed;
    const accel = this.grounded ? PHYSICS.accel : PHYSICS.airAccel;

    if (axis !== 0) {
      this.vx = approach(this.vx, targetSpeed, accel * dt);
      this.facing = axis > 0 ? 'right' : 'left';
    } else {
      const drag = this.grounded ? PHYSICS.friction : PHYSICS.airAccel * 0.55;
      this.vx = approach(this.vx, 0, drag * dt);
    }

    // Coyote time & jump buffer
    if (this.grounded) {
      this.coyote = PHYSICS.coyote;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }

    if (input.consume('jump')) {
      this.jumpBuffer = PHYSICS.jumpBuffer;
    } else {
      this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    }

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = PHYSICS.jump;
      this.grounded = false;
      this.ground = null;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.jumping = true;
      this.hooks.onJump?.();
    }

    // Saut variable : relâcher coupe la montée
    if (this.jumping && !input.isDown('jump') && this.vy < PHYSICS.jumpCut) {
      this.vy = PHYSICS.jumpCut;
      this.jumping = false;
    }
    if (this.vy >= 0) this.jumping = false;

    this.vy = Math.min(this.vy + PHYSICS.gravity * dt, PHYSICS.maxFall);

    // Déplacement horizontal
    this.x += this.vx * dt;
    resolveX(this, solids);

    // Déplacement vertical
    const wasGrounded = this.grounded;
    const wasFalling = this.vy > 0;
    this.prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    resolveY(this, solids);

    if (!wasGrounded && this.grounded && wasFalling) {
      this.hooks.onLand?.(this);
    }

    this.x = clamp(this.x, 0, Math.max(0, worldWidth - this.w));

    if (this.y > 780 && !this.fell) {
      this.fell = true;
      this.hooks.onFall?.();
    }

    // État d'animation
    let nextState = 'idle';
    if (this.hurtTimer > 0) nextState = 'hurt';
    else if (!this.grounded) nextState = this.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 28) nextState = 'run';

    if (nextState !== this.state) {
      this.state = nextState;
      this.el.dataset.state = nextState;
    }

    if (this.facing !== this.lastFacing) {
      this.lastFacing = this.facing;
      this.el.dataset.face = this.facing;
    }

    const isInvincible = this.invincible > 0;
    if (isInvincible !== this.lastInvincible) {
      this.lastInvincible = isInvincible;
      this.el.classList.toggle('is-invincible', isInvincible);
    }

    this.sync();
  }

  sync() {
    const visualX = this.x - this.offsetX;
    const visualY = this.y - this.offsetY;
    this.el.style.transform = `translate3d(${visualX.toFixed(2)}px, ${visualY.toFixed(2)}px, 0)`;
  }

  setWin() {
    this.win = true;
    this.vx = 0;
    this.vy = 0;
    this.state = 'win';
    this.el.dataset.state = 'win';
    this.el.classList.remove('is-invincible');
    this.sync();
  }

  setLose() {
    this.win = false;
    this.vx = 0;
    this.vy = 0;
    this.state = 'hurt';
    this.el.dataset.state = 'hurt';
    this.el.classList.remove('is-invincible');
    this.sync();
  }

  hit(direction = 1) {
    this.invincible = 1.45;
    this.hurtTimer = 0.42;
    this.vx = direction * 330;
    this.vy = -340;
    this.grounded = false;
    this.ground = null;
    this.jumping = false;
    this.state = 'hurt';
    this.el.dataset.state = 'hurt';
  }

  setInvincible(duration = 1.2) {
    this.invincible = Math.max(this.invincible, duration);
  }

  get rect() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
}
