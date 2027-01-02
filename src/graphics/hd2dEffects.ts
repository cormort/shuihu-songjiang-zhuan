import * as THREE from 'three';
import { VisualEffect } from './renderTypes';
import { addMesh } from './hd2dUtils';
import { addArrow, addGlow } from './qiFx';
import { propTexture } from './paintedMap';

export type EffectKind = VisualEffect['kind'];

/** Declarative dynamic light driven by the renderer's fixed PointLight pool (zero shader recompiles). */
export interface EffectLightSpec {
  color: string;
  intensity: number;
  distance: number;
  pos: THREE.Vector3;
  /** Intensity multiplier (0..1) at normalized progress `t`. Defaults to `1 - t`. */
  curve?: (t: number) => number;
}

export interface ActiveEffect {
  kind: EffectKind;
  group: THREE.Group;
  light?: EffectLightSpec;
  from: THREE.Vector3;
  to: THREE.Vector3;
  bornAt: number;
  duration: number;
  /** Latest normalized progress (0..1) evaluated by updateEffect. */
  progress: number;
  /** Advances the effect to normalized time `t` (0..1) at timestamp `now`. */
  tick: (t: number, now: number) => void;
}

/** 0..1 between `a` and `b`, held outside them. */
const within = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

type Part = (t: number) => void;

/** Cuts, rings, sparks and bolts of light at the target's feet (`group`), aimed along the blow. */
function lightEffect(kind: EffectKind, group: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, flip: boolean): Part[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y - (to.z - from.z); // the view shows up and away alike
  const aim = Math.hypot(dx, dy) > 1e-3 ? Math.atan2(dy, dx) : 0;
  const turn = (Math.cos(aim) < -0.01 ? 1 : -1) * (flip ? -1 : 1);
  const parts: Part[] = [];

  /** An arc of `r` swept through the target, growing and turning as it fades. */
  const arc = (r: number, color: string, gain: number, dir = turn, a = 0, b = 1) => {
    const g = addGlow(group, 'arc', r * 2, r * 2, color, gain);
    parts.push((t) => {
      const k = within(t, a, b);
      const size = 0.62 + 0.5 * (1 - (1 - k) ** 2);
      g.mesh.scale.setScalar(size);
      g.mesh.position.set(Math.cos(aim) * (r * -0.62 + k * 0.2), 0.66 + Math.sin(aim) * (r * -0.62 + k * 0.2), 0);
      g.mesh.rotation.z = aim + dir * (k * 1.5 - 0.75);
      g.show(k, 1.25 * (1 - k * k));
    });
  };
  /** A straight cut through the chest at angle `z`. */
  const cut = (len: number, wide: number, z: number, color: string, gain: number, a = 0, b = 1, y = 0.66) => {
    const g = addGlow(group, 'blade', len, wide, color, gain);
    g.mesh.position.y = y;
    g.mesh.rotation.z = z;
    parts.push((t) => {
      const k = within(t, a, b);
      g.mesh.scale.set(0.6 + 0.5 * Math.sqrt(k), 1 - k, 1);
      g.show(k, 1.3 * (1 - k));
    });
  };
  const ring = (r: number, color: string, gain: number, a = 0, b = 1, inward = false) => {
    const g = addGlow(group, 'ring', r * 2, r * 2, color, gain);
    parts.push((t) => {
      const k = within(t, a, b);
      g.mesh.scale.setScalar(inward ? 1 - 0.7 * k : 0.3 + 0.7 * Math.sqrt(k));
      g.show(k, 1 - k);
    });
  };
  const sparks = (size: number, color: string, gain: number, a = 0, b = 1, rise = false) => {
    const g = addGlow(group, 'sparks', size, size, color, gain, rise);
    g.mesh.position.y = 0.7;
    parts.push((t) => {
      const k = within(t, a, b);
      g.show(k, Math.min(1, (1 - k) * 2.2));
    });
  };
  /** Arcs whirling round the target. */
  const whirl = (n: number, r: number, color: string, gain: number, spins: number) => {
    for (let i = 0; i < n; i++) {
      const g = addGlow(group, 'arc', r * 2, r * 2, color, gain);
      g.mesh.position.y = 0.55;
      parts.push((t) => {
        g.mesh.rotation.z = (i / n + t * spins) * Math.PI * 2;
        g.mesh.scale.setScalar((0.45 + 0.55 * Math.sqrt(t)) * (1 - i * 0.12));
        g.show(t, Math.min(1, t * 6) * (1 - t * t));
      });
    }
  };
  const rays = (r: number, color: string, gain: number, strength: number, a = 0, b = 1) => {
    const g = addGlow(group, 'rays', r * 2, r * 2, color, gain);
    g.mesh.position.y = 0.66;
    parts.push((t) => {
      const k = within(t, a, b);
      g.mesh.scale.setScalar(0.5 + 0.5 * Math.sqrt(k));
      g.show(k, strength * (1 - k));
    });
  };

  switch (kind) {
    case 'slash':
      arc(1.0, '#9fe6ff', 1.7);
      cut(1.5, 0.2, aim + turn * 0.75, '#c4f0ff', 1.6, 0.3, 0.9);
      sparks(1.7, '#ffd76a', 2.2, 0.3);
      break;
    case 'crit_slash':
      arc(1.2, '#ffd76a', 2.2);
      arc(1.05, '#ff3a5e', 2, -turn, 0.14);
      cut(2.2, 0.26, aim + 0.8, '#ffe6a8', 2.2, 0.28, 0.9);
      cut(2.2, 0.26, aim - 0.8, '#ff8aa8', 2, 0.34, 1);
      rays(1.05, '#ffd76a', 2, 0.4, 0.26, 0.7);
      ring(1.15, '#ffb84a', 1.8, 0.28);
      sparks(2.5, '#ffd76a', 2.4, 0.28);
      sparks(2.2, '#ff6e7a', 2.1, 0.36, 1.0);
      break;
    case 'thrust':
      cut(2.1, 0.3, aim, '#9fe6ff', 1.9, 0, 0.75);
      cut(0.95, 0.16, aim + 1.1, '#dff6ff', 1.6, 0.28, 0.85);
      cut(0.95, 0.16, aim - 1.1, '#dff6ff', 1.6, 0.28, 0.85);
      sparks(1.7, '#ffd76a', 2.2, 0.28);
      break;
    case 'hit_spark':
      cut(1.2, 0.18, aim + 0.9, '#fff0c4', 1.7, 0, 0.8);
      cut(0.9, 0.14, aim - 0.7, '#fff0c4', 1.7, 0.05, 0.8);
      sparks(1.6, '#ffd76a', 2.2);
      break;
    case 'thunder': {
      const g = addGlow(group, 'bolt', 1.9, 6, '#b98bff', 1.8);
      g.mesh.position.y = 3;
      parts.push((t) => g.show(within(t, -0.01, 0.85), 1 - within(t, 0, 0.85) ** 2));
      ring(1.2, '#b98bff', 1.8, 0.08);
      sparks(2.3, '#c9a6ff', 2.4, 0.08);
      break;
    }
    case 'water':
      whirl(3, 0.95, '#58b8ff', 1.7, 0.9);
      ring(1.2, '#7fd4ff', 1.7);
      sparks(2, '#a8e4ff', 1.9, 0.1);
      sparks(2.1, '#d6f5ff', 1.7, 0.12, 1.0, true);
      break;
    case 'wind':
      whirl(3, 1, '#a8ffd8', 1.5, 1.5);
      cut(2.2, 0.16, 0.12, '#d8fff0', 1.5, 0.1, 0.8, 0.95);
      cut(2, 0.14, -0.08, '#d8fff0', 1.5, 0.25, 0.95, 0.4);
      sparks(2.2, '#b8ffe4', 1.7, 0.08, 0.95, true);
      break;
    case 'earth':
      ring(1.3, '#ffae6a', 1.8);
      ring(0.9, '#ff9a3a', 1.6, 0.18);
      cut(1.5, 0.3, 1.75, '#ffb27a', 1.8, 0, 0.6, 0.5);
      cut(1.3, 0.26, 1.2, '#ffb27a', 1.8, 0.08, 0.7, 0.45);
      sparks(2.5, '#c88a4a', 1.5);
      sparks(1.8, '#ffbe78', 2.1, 0.04, 0.72);
      break;
    case 'debuff':
      ring(0.95, '#b06aff', 1.5, 0, 0.7, true);
      ring(0.95, '#b06aff', 1.5, 0.3, 1, true);
      whirl(2, 0.75, '#b46bff', 1.5, -0.7);
      sparks(1.9, '#c785ff', 1.8, 0.08, 1.0, true);
      break;
    case 'heal':
    case 'buff': {
      const color = kind === 'heal' ? '#8ff0c0' : '#ffd76a';
      ring(1.1, color, 1.8);
      ring(0.85, color, 1.6, 0.25);
      rays(1, color, 1.5, 0.55);
      sparks(1.9, color, 2, 0.05, 1, true);
      break;
    }
  }
  return parts;
}

/** Builds the meshes for one combat effect. `from` / `to` are tile-top world positions. */
export function createEffect(
  kind: EffectKind,
  from: THREE.Vector3,
  to: THREE.Vector3,
  bornAt: number,
  duration: number,
  flip = false,
): ActiveEffect {
  const group = new THREE.Group();
  let light: EffectLightSpec | undefined;
  const { x, y, z } = to;
  const setLight = (color: string, intensity: number, distance: number, height: number, curveFn?: (t: number) => number) => {
    light = { color, intensity, distance, pos: new THREE.Vector3(x, y + height, z), curve: curveFn };
  };

  let tick: (t: number, now: number) => void;

  switch (kind) {
    case 'fire': {
      // Anchored directly at target tile so scaling expands naturally from the feet up
      group.position.set(x, y, z + 0.2);
      const flameMat = new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false });
      const flame = addMesh(group, new THREE.PlaneGeometry(1.05, 1.6), flameMat, [0, 0.75, 0]);
      flame.renderOrder = 57;
      const embers = addGlow(group, 'sparks', 2, 2, '#ff8a2a', 2.6, true);
      embers.mesh.position.y = 0.8;
      const embersHi = addGlow(group, 'sparks', 1.7, 1.9, '#ffe285', 2.3, true);
      embersHi.mesh.position.y = 0.95;
      const blast = addGlow(group, 'ring', 2.4, 2.4, '#ff9a3a', 1.8);
      setLight('#ff7e30', 3.6, 6.5, 0.9, (t) => (1 - t) * (0.85 + 0.15 * Math.sin(t * 28)));
      tick = (t, now) => {
        const s = 0.6 + Math.min(1, t * 3) * 0.4 + Math.sin(now * 0.03 + x * 2) * 0.05;
        flame.scale.setScalar(s);
        flame.position.y = 0.75 * s;
        flameMat.opacity = Math.min(1, (1 - t) * 3);
        embers.show(t, Math.min(1, (1 - t) * 2));
        const kh = within(t, 0.12, 1.0);
        embersHi.show(kh, Math.min(1, (1 - kh) * 2.2));
        blast.mesh.scale.setScalar(0.3 + 0.7 * Math.sqrt(t));
        blast.show(t, 1 - t);
      };
      break;
    }
    case 'arrow': {
      const trail = addGlow(group, 'blade', 1.4, 0.12, '#ffe3a0', 1.5);
      trail.mesh.position.x = -0.6;
      const trailSparks = addGlow(group, 'sparks', 0.85, 0.85, '#fff0c2', 1.5);
      trailSparks.mesh.position.set(-0.4, 0, 0);
      addArrow(group);
      const lob = Math.min(0.95, from.distanceTo(to) * 0.1);
      tick = (t) => {
        group.position.lerpVectors(from, to, t);
        group.position.y += 0.65 + Math.sin(t * Math.PI) * lob;
        // Points where it is flying on screen: a step away from the viewer and a step up look the same
        const rise = to.y - from.y - (to.z - from.z) + Math.cos(t * Math.PI) * Math.PI * lob;
        group.rotation.z = Math.atan2(rise, to.x - from.x);
        trail.show(0.5, 0.75 * Math.min(1, t * 4, (1 - t) * 6));
        trailSparks.show((t * 2.2) % 1, 0.55 * Math.min(1, t * 4, (1 - t) * 5));
      };
      break;
    }
    case 'muzzle': {
      // Flame blown out of a cannon's mouth; pivot at the muzzle point so scaling stays anchored
      const pivot = new THREE.Vector3(x - 1.25, y + 0.85, z + 0.3);
      const blastMat = new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false });
      const blast = addMesh(group, new THREE.PlaneGeometry(0.7, 1.3), blastMat, [0, 0, 0]);
      blast.rotation.z = Math.PI / 2;
      blast.renderOrder = 58;
      const burst = addGlow(group, 'sparks', 1.9, 1.9, '#ffb44a', 2.5);
      const shock = addGlow(group, 'ring', 1.3, 1.3, '#ffd27d', 1.8);
      shock.mesh.rotation.set(0, 0, 0);
      shock.mesh.position.set(0, 0, 0);
      group.position.copy(pivot);
      light = { color: '#ff9640', intensity: 5.5, distance: 7.5, pos: pivot.clone() };
      tick = (t) => {
        group.scale.setScalar(0.72 + t * 0.95);
        blastMat.opacity = Math.min(1, (1 - t) * 2.5);
        burst.show(t, Math.min(1, (1 - t) * 2.2));
        shock.mesh.scale.setScalar(0.35 + 0.75 * Math.sqrt(t));
        shock.show(t, 1 - t);
      };
      break;
    }
    case 'fireboat': {
      addMesh(
        group,
        new THREE.PlaneGeometry(1.8, 0.94),
        new THREE.MeshBasicMaterial({ map: propTexture('fireboat'), transparent: true, depthWrite: false }),
        [0, 0.42, 0],
      );
      addMesh(
        group,
        new THREE.PlaneGeometry(1.1, 1.7),
        new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false }),
        [0.1, 1.05, 0.05],
      );
      light = { color: '#ff7d2e', intensity: 3.2, distance: 6.5, pos: from.clone().add(new THREE.Vector3(0, 0.9, 0)) };
      tick = (t) => {
        group.position.lerpVectors(from, to, t);
        group.position.y += Math.sin(t * Math.PI * 5) * 0.045;
        light?.pos.set(group.position.x, group.position.y + 0.9, group.position.z);
      };
      break;
    }
    case 'shell': {
      // Oriented along +X; flame tip points backward (-X) and rotates cleanly along the flight tangent
      const trailMat = new THREE.MeshBasicMaterial({
        map: propTexture('flame'),
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
      const trail = addMesh(group, new THREE.PlaneGeometry(0.36, 1.05), trailMat, [-0.44, 0, 0]);
      trail.rotation.z = Math.PI / 2;
      trail.renderOrder = 58;
      const sparks = addGlow(group, 'sparks', 1.05, 1.05, '#ff9a3c', 2.2);
      sparks.mesh.position.set(-0.35, 0, 0);
      const ballMat = new THREE.MeshBasicMaterial({ color: '#211c1b', depthTest: false });
      const ball = addMesh(group, new THREE.CircleGeometry(0.16, 20), ballMat, [0, 0, 0.02]);
      ball.renderOrder = 59;
      const arcH = 1.4 + (Math.abs(to.x * 7 + to.z * 5) % 6) * 0.4;
      light = { color: '#ff8a38', intensity: 3.4, distance: 6, pos: from.clone() };
      tick = (t) => {
        group.position.lerpVectors(from, to, t);
        group.position.x -= 0.7 * (1 - t); // leaves from the muzzle, not the carriage
        group.position.y += 0.8 * (1 - t) + Math.sin(t * Math.PI) * arcH;
        const dx = to.x - from.x + 0.7;
        const rise = to.y - from.y - 0.8 - (to.z - from.z) + Math.cos(t * Math.PI) * Math.PI * arcH;
        group.rotation.z = Math.atan2(rise, dx);
        sparks.show((t * 2.5) % 1, 0.9 * (1 - t * 0.4));
        light?.pos.copy(group.position);
      };
      break;
    }
    default: {
      if (kind === 'thunder') {
        setLight('#a8dcff', 7.5, 8.5, 1.3, (t) => (t > 0.3 && t < 0.42 ? 0.18 : 1 - t));
      } else if (kind === 'crit_slash') {
        setLight('#ffb85c', 1.8, 5, 0.9, (t) => Math.max(0, 1 - t * 1.4));
      } else if (kind === 'hit_spark') {
        setLight('#ffe3a0', 2.4, 4.5, 0.8, (t) => Math.max(0, 1 - t * 1.6));
      } else if (kind === 'water') {
        setLight('#6ad0f0', 2.8, 6, 0.9);
      } else if (kind === 'heal') {
        setLight('#4de880', 2.8, 5.5, 0.9);
      } else if (kind === 'buff') {
        setLight('#ffd43b', 2.8, 5.5, 0.9);
      }
      const picture = new THREE.Group();
      picture.position.set(x, y, z + 0.1);
      group.add(picture);
      const parts = lightEffect(kind, picture, from, to, flip);
      tick = (t) => parts.forEach((part) => part(t));
      break;
    }
  }

  tick(0, bornAt);
  return { kind, group, light, from, to, bornAt, duration, progress: 0, tick };
}

/** Advances an effect; returns false once it has finished. */
export function updateEffect(fx: ActiveEffect, now: number): boolean {
  const progress = (now - fx.bornAt) / fx.duration;
  if (progress >= 1) return false;
  const t = Math.max(0, progress);
  fx.progress = t;
  fx.tick(t, now);
  return true;
}
