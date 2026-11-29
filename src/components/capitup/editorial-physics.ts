export interface PhysicsZone {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PhysicsOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  zone: PhysicsZone;
  squash: number;
  depth: number;
}

export interface FloatingCard {
  origin: { x: number; y: number };
  zone: PhysicsZone;
  depth: number;
  phase: number;
  speed: number;
}

export interface ShockwavePulse {
  x: number;
  y: number;
  age: number;
  duration: number;
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

export function advancePhysics(
  orbs: PhysicsOrb[],
  pointer: { x: number; y: number },
  pulses: ShockwavePulse[],
  elapsedMs: number,
  speed = 1,
) {
  const steps = Math.max(1, Math.ceil(clamp(elapsedMs, 0, 50) / 16.67));
  const unit = (clamp(elapsedMs, 0, 50) / steps / 16.67) * speed;
  for (let step = 0; step < steps; step++) {
    for (const orb of orbs) {
      const dx = orb.x - pointer.x;
      const dy = orb.y - pointer.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      if (distance < 180) {
        const force = (1 - distance / 180) * 0.12 * unit;
        orb.vx += (dx / distance) * force;
        orb.vy += (dy / distance) * force;
      }
      for (const pulse of pulses) {
        const px = orb.x - pulse.x;
        const py = orb.y - pulse.y;
        const pulseDistance = Math.max(1, Math.hypot(px, py));
        const wave = (pulse.age / pulse.duration) * 460;
        if (Math.abs(pulseDistance - wave) < 70) {
          const force = (1 - Math.abs(pulseDistance - wave) / 70) * 0.24 * unit;
          orb.vx += (px / pulseDistance) * force;
          orb.vy += (py / pulseDistance) * force;
        }
      }
      orb.vx = clamp(orb.vx * 0.999, -1.8, 1.8);
      orb.vy = clamp(orb.vy * 0.999, -1.8, 1.8);
      orb.x += orb.vx * unit;
      orb.y += orb.vy * unit;
      const minX = Math.min(orb.zone.maxX, orb.zone.minX + orb.radius);
      const maxX = Math.max(minX, orb.zone.maxX - orb.radius);
      const minY = Math.min(orb.zone.maxY, orb.zone.minY + orb.radius);
      const maxY = Math.max(minY, orb.zone.maxY - orb.radius);
      if (orb.x < minX || orb.x > maxX) {
        orb.x = clamp(orb.x, minX, maxX);
        orb.vx *= -0.86;
        orb.squash = Math.max(orb.squash, 0.22);
      }
      if (orb.y < minY || orb.y > maxY) {
        orb.y = clamp(orb.y, minY, maxY);
        orb.vy *= -0.86;
        orb.squash = Math.max(orb.squash, 0.22);
      }
      orb.squash *= Math.pow(0.84, unit);
    }
    for (let a = 0; a < orbs.length; a++) {
      for (let b = a + 1; b < orbs.length; b++) {
        const first = orbs[a];
        const second = orbs[b];
        const dx = second.x - first.x;
        const dy = second.y - first.y;
        const distance = Math.max(0.001, Math.hypot(dx, dy));
        const overlap = first.radius + second.radius - distance;
        if (overlap <= 0) continue;
        const nx = dx / distance;
        const ny = dy / distance;
        first.x -= nx * overlap * 0.5;
        first.y -= ny * overlap * 0.5;
        second.x += nx * overlap * 0.5;
        second.y += ny * overlap * 0.5;
        const relative =
          (second.vx - first.vx) * nx + (second.vy - first.vy) * ny;
        if (relative < 0) {
          const impulse = -relative * 0.86;
          first.vx -= impulse * nx;
          first.vy -= impulse * ny;
          second.vx += impulse * nx;
          second.vy += impulse * ny;
        }
        first.squash = Math.max(first.squash, 0.16);
        second.squash = Math.max(second.squash, 0.16);
      }
    }
    for (const orb of orbs) {
      orb.x = clamp(
        orb.x,
        Math.min(orb.zone.maxX, orb.zone.minX + orb.radius),
        Math.max(
          Math.min(orb.zone.maxX, orb.zone.minX + orb.radius),
          orb.zone.maxX - orb.radius,
        ),
      );
      orb.y = clamp(
        orb.y,
        Math.min(orb.zone.maxY, orb.zone.minY + orb.radius),
        Math.max(
          Math.min(orb.zone.maxY, orb.zone.minY + orb.radius),
          orb.zone.maxY - orb.radius,
        ),
      );
    }
  }
  for (const pulse of pulses) pulse.age += clamp(elapsedMs, 0, 50) * speed;
  return pulses.filter((pulse) => pulse.age < pulse.duration);
}
