/* =========================================================
   Construction et vie d'un niveau.
   Chaque plateforme, obstacle, bouton ou fragment est un
   véritable élément HTML ajouté au document.
   ========================================================= */

import { ENEMY } from './config.js';
import { overlaps, clamp } from './physics.js';

const FRAGMENT_GLYPHS = ['</>', '{ }', '#', ';', '< >', '[]', '&&', '=>'];

let entityCounter = 0;

export class Level {
  constructor(def, worldEl, hooks = {}) {
    this.def = def;
    this.worldEl = worldEl;
    this.hooks = hooks;

    this.platforms = [];
    this.solids = [];
    this.moving = [];
    this.crumbles = [];
    this.traps = [];
    this.fragments = [];
    this.buttons = [];
    this.doors = [];
    this.hazards = [];
    this.enemies = [];
    this.checkpoints = [];
    this.decor = [];
    this.entities = [];

    this.exit = null;
    this.flood = null;
    this.time = 0;
    this.collected = 0;
    this.required = def.fragments.length;
    this.buttonsPressed = 0;
    this.checkpoint = { ...def.spawn };

    this.build();
  }

  nextId() {
    entityCounter += 1;
    return `e${entityCounter}`;
  }

  register(entity) {
    this.entities.push(entity);
    return entity;
  }

  /* =======================================================
     Construction
     ======================================================= */
  build() {
    const { def } = this;
    this.worldEl.innerHTML = '';
    this.worldEl.style.width = `${def.width}px`;

    // Décor d'arrière-plan (vrais éléments HTML, non solides)
    for (const item of def.decor || []) {
      this.createDecor(item);
    }

    // Plateformes
    for (const data of def.platforms) this.createPlatform(data);

    // Boutons
    for (const data of def.buttons) this.createButton(data);

    // Portes
    for (const data of def.doors) this.createDoor(data);

    // Fragments
    def.fragments.forEach((data, index) => this.createFragment(data, index));

    // Zones dangereuses
    for (const data of def.hazards) this.createHazard(data);

    // Ennemis
    for (const data of def.enemies) this.createEnemy(data);

    // Checkpoints
    for (const data of def.checkpoints) this.createCheckpoint(data);

    // Sortie
    this.createExit(def.exit);

    // Flood final
    if (def.flood) this.createFlood(def.flood);

    this.updateExitVisual();
  }

  createPlatform(data) {
    const kind = data.kind || 'ice';
    const tag = data.tag || 'div';
    const entity = {
      id: this.nextId(),
      type: 'platform',
      tag,
      kind,
      x: data.x,
      y: data.y,
      w: data.w,
      h: data.h,
      baseX: data.x,
      baseY: data.y,
      active: true,
      move: data.move || null,
      crumble: Boolean(data.crumble),
      trap: Boolean(data.trap),
      state: 'idle',
      standTime: 0,
      timer: 0,
      open: false,
      el: null,
      visual: null,
    };

    const wrapper = document.createElement(
      tag === 'li' ? 'ul' : tag === 'td' ? 'table' : tag
    );
    wrapper.className = 'entity platform-entity';
    wrapper.dataset.tag = tag;
    wrapper.style.left = `${data.x}px`;
    wrapper.style.top = `${data.y}px`;
    wrapper.style.width = `${data.w}px`;
    wrapper.style.height = `${data.h}px`;
    wrapper.setAttribute('aria-hidden', 'true');

    let visual = wrapper;
    let trapSummary = null;

    if (tag === 'li') {
      wrapper.classList.add('el-list');
      visual = document.createElement('li');
      wrapper.appendChild(visual);
    } else if (tag === 'td') {
      wrapper.classList.add('el-table');
      const tbody = document.createElement('tbody');
      const tr = document.createElement('tr');
      visual = document.createElement('td');
      tr.appendChild(visual);
      tbody.appendChild(tr);
      wrapper.appendChild(tbody);
    } else if (tag === 'details') {
      const summary = document.createElement('summary');
      summary.className = 'trap-lid';
      const hinge = document.createElement('span');
      hinge.className = 'trap-hinge';
      wrapper.appendChild(summary);
      wrapper.appendChild(hinge);
      wrapper.classList.add('platform-entity--trap');
      trapSummary = summary;
      visual = wrapper;
    } else if (tag === 'p') {
      wrapper.classList.add('el-paragraph');
    }

    if (kind === 'ground') wrapper.classList.add('platform-entity--ground');
    if (kind === 'moving') wrapper.classList.add('platform-entity--moving');
    if (entity.crumble) wrapper.classList.add('platform-entity--crumble');
    if (entity.trap) wrapper.classList.add('platform-entity--trap');

    visual.classList.add('el-platform');
    if (kind === 'ground') visual.classList.add('el-platform--ground');
    if (kind === 'moving') visual.classList.add('el-platform--moving');
    if (kind === 'crumble') visual.classList.add('el-platform--crumble');
    if (kind === 'trap') visual.classList.add('el-platform--trap');
    if (tag === 'li' || tag === 'td') visual.classList.add('el-platform--thin');

    const label = document.createElement('span');
    label.className = 'tag-label';
    label.textContent = `<${tag}>`;
    if (trapSummary) trapSummary.appendChild(label);
    else visual.appendChild(label);

    entity.el = wrapper;
    entity.visual = visual;

    this.worldEl.appendChild(wrapper);
    this.register(entity);
    this.platforms.push(entity);
    this.solids.push(entity);

    if (entity.move) this.moving.push(entity);
    if (entity.crumble) this.crumbles.push(entity);
    if (entity.trap) this.traps.push(entity);
  }

  createButton(data) {
    const entity = {
      id: this.nextId(),
      type: 'button',
      tag: 'button',
      x: data.x,
      y: data.y,
      w: data.w,
      h: data.h,
      active: true,
      pressed: false,
      doorId: data.id,
      label: data.label,
      el: null,
    };

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'entity el-switch';
    btn.style.left = `${data.x}px`;
    btn.style.top = `${data.y}px`;
    btn.style.width = `${data.w}px`;
    btn.style.height = `${data.h}px`;
    btn.tabIndex = -1;
    btn.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-label', `Bouton ${data.label}`);

    const led = document.createElement('span');
    led.className = 'switch-led';
    const label = document.createElement('span');
    label.className = 'switch-label';
    label.textContent = data.label;
    btn.append(led, label);

    entity.el = btn;
    this.worldEl.appendChild(btn);
    this.register(entity);
    this.buttons.push(entity);
    this.solids.push(entity);
  }

  createDoor(data) {
    const entity = {
      id: this.nextId(),
      type: 'door',
      tag: 'div',
      x: data.x,
      y: data.y,
      w: data.w,
      h: data.h,
      active: true,
      open: false,
      doorId: data.id,
      el: null,
    };

    const door = document.createElement('div');
    door.className = 'entity el-door';
    door.style.left = `${data.x}px`;
    door.style.top = `${data.y}px`;
    door.style.width = `${data.w}px`;
    door.style.height = `${data.h}px`;
    door.setAttribute('aria-hidden', 'true');

    entity.el = door;
    this.worldEl.appendChild(door);
    this.register(entity);
    this.doors.push(entity);
    this.solids.push(entity);
  }

  createFragment(data, index) {
    const entity = {
      id: this.nextId(),
      type: 'fragment',
      tag: 'span',
      x: data.x,
      y: data.y,
      w: 34,
      h: 34,
      // Le CSS centre le fragment sur (x, y) via des marges négatives.
      visualX: data.x - 17,
      visualY: data.y - 17,
      active: true,
      collected: false,
      el: null,
    };

    const span = document.createElement('span');
    span.className = 'entity el-fragment';
    span.style.left = `${data.x}px`;
    span.style.top = `${data.y}px`;
    span.textContent = FRAGMENT_GLYPHS[index % FRAGMENT_GLYPHS.length];
    span.setAttribute('aria-hidden', 'true');

    entity.el = span;
    this.worldEl.appendChild(span);
    this.register(entity);
    this.fragments.push(entity);
  }

  createHazard(data) {
    const entity = {
      id: this.nextId(),
      type: 'hazard',
      tag: data.variant === 'form' ? 'form' : 'div',
      x: data.x,
      y: data.y,
      w: data.w,
      h: data.h,
      active: true,
      variant: data.variant || 'error',
      el: null,
    };

    const el = document.createElement(data.variant === 'form' ? 'form' : 'div');
    el.className = 'entity el-hazard';
    if (data.variant === 'form') el.classList.add('el-hazard--form');
    el.style.left = `${data.x}px`;
    el.style.top = `${data.y}px`;
    el.style.width = `${data.w}px`;
    el.style.height = `${data.h}px`;
    el.setAttribute('aria-hidden', 'true');
    if (data.variant === 'form') {
      el.action = '#';
      el.addEventListener('submit', (event) => event.preventDefault());
    }

    const label = document.createElement('span');
    label.className = 'el-hazard__label';
    label.textContent = data.label;
    el.appendChild(label);

    entity.el = el;
    this.worldEl.appendChild(el);
    this.register(entity);
    this.hazards.push(entity);
  }

  createEnemy(data) {
    const entity = {
      id: this.nextId(),
      type: 'enemy',
      tag: 'div',
      x: data.x,
      y: data.y,
      w: ENEMY.w,
      h: ENEMY.h,
      // Le CSS centre le bug horizontalement et le pose sur (x, y).
      visualX: data.x - ENEMY.w / 2,
      visualY: data.y - ENEMY.h,
      baseX: data.x,
      left: data.left,
      right: data.right,
      speed: data.speed || 50,
      dir: 1,
      dead: false,
      el: null,
    };

    const bug = document.createElement('div');
    bug.className = 'entity el-bug';
    bug.style.left = `${data.x}px`;
    bug.style.top = `${data.y}px`;
    bug.setAttribute('aria-hidden', 'true');

    const body = document.createElement('div');
    body.className = 'bug-body';
    const eyeL = document.createElement('span');
    eyeL.className = 'bug-eye bug-eye--l';
    const eyeR = document.createElement('span');
    eyeR.className = 'bug-eye bug-eye--r';
    body.append(eyeL, eyeR);

    const label = document.createElement('span');
    label.className = 'bug-label';
    label.textContent = '404';

    for (let i = 0; i < 4; i += 1) {
      const leg = document.createElement('span');
      leg.className = 'bug-leg';
      body.appendChild(leg);
    }

    bug.append(body, label);

    entity.el = bug;
    this.worldEl.appendChild(bug);
    this.register(entity);
    this.enemies.push(entity);
  }

  createCheckpoint(data) {
    const entity = {
      id: this.nextId(),
      type: 'checkpoint',
      tag: 'div',
      x: data.x,
      y: data.y,
      w: 40,
      h: 64,
      // Le mât est centré sur x et posé sur la ligne y.
      visualX: data.x - 20,
      visualY: data.y - 64,
      active: true,
      reached: false,
      spawn: { x: data.x - 19, y: data.y - 50 },
      el: null,
    };

    const el = document.createElement('div');
    el.className = 'entity el-checkpoint';
    el.style.left = `${data.x}px`;
    el.style.top = `${data.y}px`;
    el.setAttribute('aria-hidden', 'true');

    const pole = document.createElement('span');
    pole.className = 'el-checkpoint__pole';
    const flag = document.createElement('span');
    flag.className = 'el-checkpoint__flag';
    el.append(pole, flag);

    entity.el = el;
    this.worldEl.appendChild(el);
    this.register(entity);
    this.checkpoints.push(entity);
  }

  createExit(data) {
    const entity = {
      id: this.nextId(),
      type: 'exit',
      tag: 'a',
      // Le CSS décale le portail de -37px / -54px depuis son point d'ancrage.
      x: data.x - 37,
      y: data.y - 54,
      w: 74,
      h: 108,
      unlocked: false,
      el: null,
    };

    const el = document.createElement('a');
    el.className = 'entity el-exit';
    el.href = '#';
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('aria-label', 'Sortie de niveau');
    el.addEventListener('click', (event) => event.preventDefault());
    el.style.left = `${data.x}px`;
    el.style.top = `${data.y}px`;

    const ring = document.createElement('span');
    ring.className = 'el-exit__ring';
    const core = document.createElement('span');
    core.className = 'el-exit__core';
    core.textContent = '</a>';
    const label = document.createElement('span');
    label.className = 'el-exit__label';
    label.textContent = 'VERROUILLÉ';

    el.append(ring, core, label);

    entity.el = el;
    this.worldEl.appendChild(el);
    this.register(entity);
    this.exit = entity;
  }

  createFlood(data) {
    const el = document.createElement('div');
    el.className = 'entity el-flood';
    el.style.left = '0px';
    el.style.top = `${data.startY}px`;
    el.style.width = `${this.def.width}px`;
    el.style.height = `${Math.max(0, 720 - data.startY)}px`;
    el.setAttribute('aria-hidden', 'true');

    const wave = document.createElement('div');
    wave.className = 'el-flood__wave';
    const label = document.createElement('span');
    label.className = 'el-flood__label';
    label.textContent = 'RESET EN COURS';
    el.append(wave, label);

    this.flood = {
      id: this.nextId(),
      type: 'flood',
      tag: 'div',
      x: 0,
      y: data.startY,
      w: this.def.width,
      h: Math.max(0, 720 - data.startY),
      startY: data.startY,
      minY: data.minY,
      delay: data.delay,
      speed: data.speed,
      elapsed: 0,
      started: false,
      el,
    };

    this.worldEl.appendChild(el);
    this.register(this.flood);
  }

  createDecor(item) {
    const el = document.createElement(item.type === 'heading' ? 'h1' : item.type === 'code' ? 'code' : 'div');
    el.className = `world-decor world-decor--${item.type}`;
    el.style.left = `${item.x}px`;
    el.style.top = `${item.y}px`;
    el.style.fontSize = `${item.size || 16}px`;
    el.style.opacity = item.opacity ?? 0.1;
    el.setAttribute('aria-hidden', 'true');
    el.textContent = item.text;
    this.worldEl.appendChild(el);
    this.decor.push(el);
  }

  /* =======================================================
     Mise à jour
     ======================================================= */
  update(dt, player, difficulty) {
    this.time += dt;

    // Plateformes mobiles
    for (const platform of this.moving) {
      const { axis, amp, speed, phase } = platform.move;
      const offset = Math.sin(this.time * speed + phase) * amp;
      const nx = platform.baseX + (axis === 'x' ? offset : 0);
      const ny = platform.baseY + (axis === 'y' ? offset : 0);
      const dx = nx - platform.x;
      const dy = ny - platform.y;

      platform.x = nx;
      platform.y = ny;
      platform.el.style.transform = `translate3d(${nx - platform.baseX}px, ${ny - platform.baseY}px, 0)`;

      if (player.grounded && player.ground === platform) {
        player.x += dx;
        player.y += dy;
      }
    }

    // Cases qui s'effondrent
    for (const platform of this.crumbles) {
      if (platform.state === 'idle') {
        if (player.grounded && player.ground === platform) {
          platform.standTime += dt;
          if (platform.standTime > 0.4) {
            platform.state = 'shaking';
            platform.timer = 0.3;
            platform.visual.classList.add('is-shaking');
          }
        } else {
          platform.standTime = Math.max(0, platform.standTime - dt * 2);
        }
      } else if (platform.state === 'shaking') {
        platform.timer -= dt;
        if (platform.timer <= 0) {
          platform.state = 'gone';
          platform.timer = 2.2;
          platform.active = false;
          platform.visual.classList.remove('is-shaking');
          platform.visual.classList.add('is-gone');
        }
      } else if (platform.state === 'gone') {
        platform.timer -= dt;
        if (platform.timer <= 0) {
          platform.state = 'idle';
          platform.active = true;
          platform.standTime = 0;
          platform.visual.classList.remove('is-gone');
        }
      }
    }

    // Trappes <details>
    for (const platform of this.traps) {
      if (!platform.open) {
        if (player.grounded && player.ground === platform) {
          platform.standTime += dt;
          if (platform.standTime > 0.22) this.openTrap(platform);
        } else {
          platform.standTime = Math.max(0, platform.standTime - dt * 2);
        }
      } else {
        platform.timer -= dt;
        if (platform.timer <= 0 && !overlaps(player, platform)) {
          this.closeTrap(platform);
        }
      }
    }

    // Ennemis
    const enemyFactor = difficulty?.enemySpeed ?? 1;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      enemy.x += enemy.dir * enemy.speed * enemyFactor * dt;

      if (enemy.x < enemy.left) {
        enemy.x = enemy.left;
        enemy.dir = 1;
      } else if (enemy.x > enemy.right) {
        enemy.x = enemy.right;
        enemy.dir = -1;
      }

      const dx = enemy.x - enemy.baseX;
      enemy.el.style.transform = `translate3d(${dx}px, 0, 0) scaleX(${enemy.dir})`;
    }

    // Flood final
    if (this.flood) {
      const flood = this.flood;
      flood.elapsed += dt;
      if (!flood.started && flood.elapsed >= flood.delay) {
        flood.started = true;
        this.hooks.onFloodStart?.();
      }
      if (flood.started) {
        const floodSpeed = difficulty?.floodSpeed ?? flood.speed;
        flood.y = Math.max(flood.minY, flood.startY - (flood.elapsed - flood.delay) * floodSpeed);
        flood.h = Math.max(0, 720 - flood.y);
        flood.el.style.top = `${flood.y}px`;
        flood.el.style.height = `${flood.h}px`;
      }
    }
  }

  openTrap(platform) {
    platform.open = true;
    platform.active = false;
    platform.timer = 1.5;
    platform.el.open = true;
    platform.visual.classList.add('is-open');
    this.hooks.onTrap?.(platform);
  }

  closeTrap(platform) {
    platform.open = false;
    platform.active = true;
    platform.standTime = 0;
    platform.el.open = false;
    platform.visual.classList.remove('is-open');
  }

  resetFlood() {
    if (!this.flood) return;
    const flood = this.flood;
    flood.elapsed = 0;
    flood.started = false;
    flood.y = flood.startY;
    flood.h = Math.max(0, 720 - flood.startY);
    flood.el.style.top = `${flood.y}px`;
    flood.el.style.height = `${flood.h}px`;
  }

  /* =======================================================
     Interactions
     ======================================================= */
  activateButton(button) {
    if (button.pressed) return false;
    button.pressed = true;
    button.el.classList.add('is-pressed');

    const door = this.doors.find((d) => d.doorId === button.doorId);
    if (door && !door.open) {
      door.open = true;
      door.active = false;
      door.el.classList.add('is-open');
    }

    this.buttonsPressed += 1;
    return { button, door };
  }

  collectFragment(fragment) {
    if (fragment.collected) return false;
    fragment.collected = true;
    fragment.active = false;
    fragment.el.classList.add('is-collected');
    this.collected += 1;
    window.setTimeout(() => {
      fragment.el.hidden = true;
    }, 320);

    if (this.collected >= this.required) this.unlockExit();
    return true;
  }

  unlockExit() {
    if (!this.exit || this.exit.unlocked) return false;
    this.exit.unlocked = true;
    this.exit.el.classList.add('is-unlocked');
    this.exit.el.querySelector('.el-exit__label').textContent = 'SORTIE';
    return true;
  }

  updateExitVisual() {
    if (!this.exit) return;
    const label = this.exit.el.querySelector('.el-exit__label');
    if (this.exit.unlocked) {
      this.exit.el.classList.add('is-unlocked');
      label.textContent = 'SORTIE';
    } else {
      label.textContent = `${this.collected}/${this.required}`;
    }
  }

  setCheckpoint(checkpoint) {
    checkpoint.reached = true;
    checkpoint.el.classList.add('is-active');
    this.checkpoint = { ...checkpoint.spawn };
  }

  stompEnemy(enemy) {
    if (enemy.dead) return;
    enemy.dead = true;
    enemy.el.classList.add('is-squashed');
    window.setTimeout(() => enemy.el.classList.add('is-dead'), 350);
  }

  /* =======================================================
     Requêtes
     ======================================================= */
  touchingHazard(player) {
    for (const hazard of this.hazards) {
      if (!hazard.active) continue;
      if (overlaps(player, hazard)) return hazard;
    }
    if (this.flood && this.flood.started) {
      const rect = { x: 0, y: this.flood.y + 4, w: this.def.width, h: this.flood.h };
      if (overlaps(player, rect)) return this.flood;
    }
    return null;
  }

  touchingEnemy(player) {
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const bounds = {
        x: enemy.x - ENEMY.w / 2,
        y: enemy.y - ENEMY.h,
        w: ENEMY.w,
        h: ENEMY.h,
      };
      if (overlaps(player, bounds)) return enemy;
    }
    return null;
  }

  touchingButton(player) {
    for (const button of this.buttons) {
      if (button.pressed) continue;
      if (overlaps(player, button)) return button;
    }
    return null;
  }

  touchingFragment(player) {
    for (const fragment of this.fragments) {
      if (fragment.collected) continue;
      const bounds = {
        x: fragment.visualX,
        y: fragment.visualY,
        w: fragment.w,
        h: fragment.h,
      };
      if (overlaps(player, bounds)) return fragment;
    }
    return null;
  }

  touchingCheckpoint(player) {
    for (const checkpoint of this.checkpoints) {
      if (checkpoint.reached) continue;
      const bounds = {
        x: checkpoint.visualX,
        y: checkpoint.visualY,
        w: checkpoint.w,
        h: checkpoint.h,
      };
      if (overlaps(player, bounds)) return checkpoint;
    }
    return null;
  }

  touchingExit(player) {
    if (!this.exit) return null;
    return overlaps(player, this.exit) ? this.exit : null;
  }

  getFocus(player) {
    if (player.ground) return player.ground;
    return (
      this.touchingButton(player) ||
      this.touchingFragment(player) ||
      this.touchingHazard(player) ||
      this.touchingEnemy(player) ||
      this.touchingCheckpoint(player) ||
      this.touchingExit(player)
    );
  }

  get remainingFragments() {
    return Math.max(0, this.required - this.collected);
  }

  get progress() {
    return this.required === 0 ? 1 : this.collected / this.required;
  }

  get floodActive() {
    return Boolean(this.flood?.started);
  }

  clampCamera(cameraX, viewW) {
    const maxX = Math.max(0, this.def.width - viewW);
    if (this.def.width <= viewW) return (this.def.width - viewW) / 2;
    return clamp(cameraX, 0, maxX);
  }

  /* =======================================================
     Inspecteur DOM
     ======================================================= */
  describeDom() {
    const lines = [];
    lines.push({ id: 'root', depth: 0, tag: 'div', attrs: 'class="world"', text: '', kind: 'root' });

    for (const entity of this.entities) {
      const tag = entity.tag;
      let attrs = '';
      let text = '';

      if (entity.type === 'platform') {
        attrs = `class="el-platform${entity.kind === 'ground' ? ' el-platform--ground' : ''}"`;
      } else if (entity.type === 'button') {
        attrs = `class="el-switch"`;
        text = entity.label;
      } else if (entity.type === 'door') {
        attrs = `class="el-door"`;
        text = 'LOCKED';
      } else if (entity.type === 'fragment') {
        attrs = `class="el-fragment"`;
        text = entity.el.textContent;
      } else if (entity.type === 'hazard') {
        attrs = `class="el-hazard"`;
        text = entity.el.textContent;
      } else if (entity.type === 'enemy') {
        attrs = `class="el-bug"`;
        text = '404';
      } else if (entity.type === 'checkpoint') {
        attrs = `class="el-checkpoint"`;
      } else if (entity.type === 'exit') {
        attrs = `class="el-exit"`;
        text = '</a>';
      } else if (entity.type === 'flood') {
        attrs = `class="el-flood"`;
        text = 'RESET';
      }

      lines.push({
        id: entity.id,
        depth: 1,
        tag,
        attrs,
        text,
        kind: entity.type,
      });
    }

    return lines;
  }
}
