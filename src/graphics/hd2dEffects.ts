import * as THREE from 'three';
import { VisualEffect } from './renderTypes';
import { addMesh } from './hd2dUtils';
import { addBlot, addPicture, addStroke, arrowTexture } from './inkBrush';
import { propTexture } from './paintedMap';

export type EffectKind = VisualEffect['kind'];

export interface ActiveEffect {
  kind: EffectKind;
  group: THREE.Group;
  light?: THREE.PointLight;
  baseIntensity: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  bornAt: number;
  duration: number;
  /** Moves a brush-painted effect on; the others are moved by updateEffect. */
  tick?: (t: number) => void;
}

type Point = [number, number];
/** `n` points of a curve given by a function of 0..1. */
const curve = (n: number, f: (u: number) => Point): Point[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const arc = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) =>
  curve(28, (u) => {
    const a = a0 + (a1 - a0) * u;
    const r = r0 + (r1 - r0) * u;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
/** 0..1 between `a` and `b`, held outside them. */
const within = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/**
 * Brush-painted effects, drawn on an upright plane round the target's feet. The view shows upright planes and the
 * ground without foreshortening, so what is painted here is what is seen.
 */
function paintEffect(kind: EffectKind, group: THREE.Group, mirrored: boolean): ((t: number) => void) | undefined {
  const fade = (t: number, from = 0.6) => 1 - within(t, from, 1);
  switch (kind) {
    case 'slash': {
      // One cut across the body, pulled away from the attacker
      const cut = addStroke(group, arc(-0.72, -0.3, 1.32, 1.22, 1.55, -0.12), 0.46, '#fbf4e2');
      const flecks = addBlot(group, 0.75, '#2b2420');
      flecks.position.set(0.1, 0.5, 0);
      group.scale.x = mirrored ? -1 : 1;
      return (t) => {
        cut.draw(within(t, 0.4, 1) * 0.85, within(t, 0, 0.42), fade(t));
        flecks.scale.setScalar(0.4 + within(t, 0.3, 0.8) * 0.8);
        flecks.material.opacity = t < 0.3 ? 0 : fade(t, 0.45) * 0.75;
      };
    }
    case 'thunder': {
      const jag: Point[] = [[0.35, 4.6], [-0.1, 3.7], [0.28, 3.2], [-0.3, 2.2], [0.16, 1.75], [-0.12, 0.95], [0.1, 0.7], [0, 0.1]];
      const bolt = addStroke(group, jag, 0.4, '#f4faff', '#34506e');
      const branch = addStroke(group, [[-0.3, 2.2], [-0.62, 1.85], [-0.5, 1.6], [-0.95, 1.15]], 0.2, '#e3f1ff', '#34506e');
      const mark = addBlot(group, 1.5, '#34506e');
      mark.position.y = 0.15;
      return (t) => {
        const flash = t > 0.3 && t < 0.42 ? 0.25 : fade(t, 0.55);
        bolt.draw(0, within(t, 0, 0.18), flash);
        branch.draw(0, within(t, 0.1, 0.25), flash);
        mark.scale.setScalar(0.3 + within(t, 0.12, 0.5) * 0.8);
        mark.material.opacity = t < 0.12 ? 0 : fade(t, 0.5) * 0.8;
      };
    }
    case 'water': {
      const waves = [
        addStroke(group, arc(0.1, 0.52, 0.86, 0.12, 3.5, -2.6), 0.38, '#e9f4f4', '#2c5f80'),
        addStroke(group, arc(-0.34, 0.26, 0.62, 0.1, 3.4, -2.4), 0.28, '#8fc0cf', '#2c5f80'),
      ];
      const spray = addBlot(group, 1.5, '#eaf5f5');
      spray.position.set(0.1, 0.8, 0);
      return (t) => {
        waves.forEach((w, i) => w.draw(within(t, 0.6, 1.2), within(t, i * 0.1, 0.55 + i * 0.1), fade(t, 0.65)));
        spray.scale.setScalar(0.4 + t * 0.8);
        spray.material.opacity = t < 0.25 ? 0 : fade(t, 0.5) * 0.8;
      };
    }
    case 'wind': {
      const gusts = [0.2, 0.62, 1.08].map((y, i) => {
        const curl = arc(0.45 - i * 0.2, y + 0.17, 0.17, 0.05, -Math.PI / 2, Math.PI * 1.2);
        const run = curve(18, (u) => [-1.15 + u * (1.6 - i * 0.2), y + Math.sin(u * Math.PI) * 0.12 * (1 - u)] as Point);
        return addStroke(group, [...run, ...curl], 0.2 - i * 0.02, '#eff6ea', '#5d7d6d');
      });
      return (t) => gusts.forEach((g, i) => g.draw(within(t, 0.45 + i * 0.05, 1.05), within(t, i * 0.1, 0.5 + i * 0.1), fade(t, 0.75)));
    }
    case 'earth': {
      const dust = addBlot(group, 1.7, '#8b6a45');
      const stones = Array.from({ length: 6 }, (_, i) => {
        const stone = addBlot(group, 0.34 + (i % 3) * 0.1, i % 2 ? '#4a3a2b' : '#6d5439');
        return { stone, vx: (i - 2.5) * 0.32, vy: 1.3 + ((i * 7) % 4) * 0.3 };
      });
      dust.position.y = 0.2;
      return (t) => {
        dust.scale.setScalar(0.4 + t * 0.9);
        dust.material.opacity = fade(t, 0.35) * 0.8;
        for (const { stone, vx, vy } of stones) {
          stone.position.set(vx * t * 1.6, 0.15 + vy * t * 2 - 2.6 * t * t, 0);
          stone.material.opacity = fade(t);
        }
      };
    }
    case 'debuff': {
      const smoke = [-0.32, 0.3, 0].map((x, i) => {
        const puff = addBlot(group, 0.95, i === 1 ? '#6a5480' : '#3b3048');
        puff.position.set(x, 0.35 + i * 0.3, 0);
        return puff;
      });
      const coil = addStroke(group, arc(0, 0.62, 0.66, 0.14, -1.2, 6.6), 0.2, '#9b86b0', '#2f2639');
      return (t) => {
        smoke.forEach((puff, i) => {
          puff.scale.setScalar(0.4 + within(t, i * 0.1, 1) * 0.9);
          puff.position.y += 0.006;
          puff.material.opacity = within(t, i * 0.1, 0.3 + i * 0.1) * fade(t, 0.55) * 0.6;
        });
        coil.draw(within(t, 0.5, 1.1), within(t, 0, 0.55), fade(t, 0.7));
      };
    }
    case 'heal':
    case 'buff': {
      // A circle in one breath round the hero, with light strokes rising out of it
      const [pale, deep] = kind === 'heal' ? ['#d9efd2', '#4f8a62'] : ['#ffe9ae', '#b0792a'];
      const circle = addStroke(group, arc(0, 0.62, 0.8, 0.74, -2, 3.9), 0.2, pale, deep);
      const rays = [-0.5, -0.18, 0.2, 0.52].map((x, i) => {
        const g = new THREE.Group();
        g.position.x = x;
        group.add(g);
        const h = 0.36 + (i % 2) * 0.16;
        return { g, ray: addStroke(g, curve(6, (u) => [Math.sin(u * 3) * 0.03, u * h] as Point), 0.11, pale, deep), late: ((i * 2) % 3) * 0.1 };
      });
      return (t) => {
        circle.draw(within(t, 0.6, 1.3), within(t, 0, 0.5), fade(t, 0.65));
        for (const { g, ray, late } of rays) {
          const u = within(t, 0.1 + late, 0.8 + late);
          g.position.y = 0.1 + u * 1.1;
          ray.draw(0, 1, Math.sin(u * Math.PI));
        }
      };
    }
    default:
      return undefined;
  }
}

/** Builds the meshes for one combat effect. `from` / `to` are tile-top world positions. */
export function createEffect(
  kind: EffectKind,
  from: THREE.Vector3,
  to: THREE.Vector3,
  bornAt: number,
  duration: number,
): ActiveEffect {
  const group = new THREE.Group();
  let light: THREE.PointLight | undefined;
  let baseIntensity = 0;
  const { x, y, z } = to;
  const addLight = (color: string, intensity: number, distance: number, height: number) => {
    baseIntensity = intensity;
    light = new THREE.PointLight(color, intensity, distance);
    light.position.set(x, y + height, z);
    group.add(light);
  };

  switch (kind) {
    case 'fire':
      // Just in front of the unit it burns
      addMesh(
        group,
        new THREE.PlaneGeometry(1.05, 1.6),
        new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false }),
        [x, y + 0.75, z + 0.2],
      );
      break;
    case 'arrow':
      addPicture(group, arrowTexture(), 0.95, 0.18);
      break;
    case 'muzzle': {
      // Flame blown out of a cannon's mouth; pivot at the muzzle point so scaling stays anchored
      const pivot = new THREE.Vector3(x - 1.25, y + 0.85, z + 0.3);
      const blast = addMesh(
        group,
        new THREE.PlaneGeometry(0.7, 1.3),
        new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false }),
        [0, 0, 0],
      );
      blast.rotation.z = Math.PI / 2;
      group.position.copy(pivot);
      return { kind, group, light, baseIntensity, from, to: pivot, bornAt, duration };
    }
    case 'fireboat':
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
      break;
    case 'shell': {
      const trail = addMesh(
        group,
        new THREE.PlaneGeometry(0.34, 1),
        new THREE.MeshBasicMaterial({ map: propTexture('flame'), transparent: true, depthWrite: false }),
        [0.42, 0, 0],
      );
      trail.rotation.z = -Math.PI / 2;
      addMesh(group, new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: '#211c1b' }), [0, 0, 0.02]);
      break;
    }
    default: {
      if (kind === 'thunder') addLight('#a8dcff', 7.5, 8, 1.3);
      else if (kind === 'heal') addLight('#4de880', 2.5, 5.5, 0.9);
      else if (kind === 'buff') addLight('#ffd43b', 2.5, 5.5, 0.9);
      const picture = new THREE.Group();
      picture.position.set(x, y, z + 0.1);
      group.add(picture);
      const tick = paintEffect(kind, picture, from.x > to.x);
      tick?.(0);
      return { kind, group, light, baseIntensity, from, to, bornAt, duration, tick };
    }
  }
  return { kind, group, light, baseIntensity, from, to, bornAt, duration };
}

/** Advances an effect; returns false once it has finished. */
export function updateEffect(fx: ActiveEffect, now: number): boolean {
  const progress = (now - fx.bornAt) / fx.duration;
  if (progress >= 1) return false;
  const t = Math.max(0, progress);
  if (fx.tick) {
    fx.tick(t);
    if (fx.light) fx.light.intensity = fx.baseIntensity * (1 - t);
  } else if (fx.kind === 'fireboat') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
  } else if (fx.kind === 'shell') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
    fx.group.position.x -= 0.7 * (1 - t); // leaves from the muzzle, not the carriage
    fx.group.position.y +=
      0.8 * (1 - t) + Math.sin(t * Math.PI) * (1.4 + (Math.abs(fx.to.x * 7 + fx.to.z * 5) % 6) * 0.4);
  } else if (fx.kind === 'arrow') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
    const lob = Math.min(0.95, fx.from.distanceTo(fx.to) * 0.1); // nearly flat at close range
    fx.group.position.y += 0.65 + Math.sin(t * Math.PI) * lob;
    // Points where it is flying on screen: a step away from the viewer and a step up look the same
    const rise = fx.to.y - fx.from.y - (fx.to.z - fx.from.z) + Math.cos(t * Math.PI) * Math.PI * lob;
    fx.group.rotation.z = Math.atan2(rise, fx.to.x - fx.from.x);
  } else if (fx.kind === 'muzzle') {
    const scale = 0.72 + t * 0.95;
    fx.group.scale.setScalar(scale);
    ((fx.group.children[0] as THREE.Mesh).material as THREE.Material).opacity = Math.min(1, (1 - t) * 2.5);
  } else {
    // fire: the mesh sits at a world position, so shift the group to grow around the target tile
    const scale = 0.6 + Math.min(1, t * 3) * 0.4 + Math.sin(now * 0.03 + fx.to.x * 2) * 0.05;
    fx.group.scale.setScalar(scale);
    fx.group.position.copy(fx.to).multiplyScalar(1 - scale);
    ((fx.group.children[0] as THREE.Mesh).material as THREE.Material).opacity = Math.min(1, (1 - t) * 3);
  }
  return true;
}
