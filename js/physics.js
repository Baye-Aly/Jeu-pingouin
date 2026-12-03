/* =========================================================
   Physique AABB, résolution de collisions et utilitaires
   ========================================================= */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (a, b, t) => a + (b - a) * t;

/** Rapproche `current` de `target` d'au plus `delta`. */
export function approach(current, target, delta) {
  if (current < target) return Math.min(current + delta, target);
  if (current > target) return Math.max(current - delta, target);
  return target;
}

export function overlaps(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function rectAround(cx, cy, w, h) {
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/**
 * Déplace horizontalement puis résout les collisions.
 * `solids` contient des rectangles avec `active` optionnel.
 */
export function resolveX(body, solids) {
  body.hitWall = 0;
  for (const solid of solids) {
    if (solid.active === false) continue;
    if (!overlaps(body, solid)) continue;

    if (body.vx > 0) {
      body.x = solid.x - body.w;
      body.hitWall = 1;
    } else if (body.vx < 0) {
      body.x = solid.x + solid.w;
      body.hitWall = -1;
    } else {
      // Immobile mais enchevêtré : on pousse vers le côté le plus proche.
      const pushLeft = body.x + body.w - solid.x;
      const pushRight = solid.x + solid.w - body.x;
      body.x += pushLeft < pushRight ? -pushLeft : pushRight;
    }
    body.vx = 0;
  }
}

/**
 * Déplace verticalement puis résout les collisions.
 * Renseigne `grounded` et `ground`.
 */
export function resolveY(body, solids) {
  body.grounded = false;
  body.ground = null;

  for (const solid of solids) {
    if (solid.active === false) continue;
    if (!overlaps(body, solid)) continue;

    if (body.vy > 0) {
      body.y = solid.y - body.h;
      body.vy = 0;
      body.grounded = true;
      body.ground = solid;
    } else if (body.vy < 0) {
      body.y = solid.y + solid.h;
      body.vy = 0;
    }
  }
}
