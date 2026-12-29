import * as THREE from 'three';
import { VisualEffect } from './renderTypes';
import { addMesh } from './hd2dUtils';
import { addBlot, addPicture, addStroke, arrowTexture, subdivide } from './inkBrush';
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

type Point = [number, number];
/** `n` points of a curve given by a function of 0..1. */
const curve = (n: number, f: (u: number) => Point): Point[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const arc = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, steps = 28) =>
  curve(steps, (u) => {
    const a = a0 + (a1 - a0) * u;
    const r = r0 + (r1 - r0) * u;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
/** 0..1 between `a` and `b`, held outside them. */
const within = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const fade = (t: number, from = 0.6) => 1 - within(t, from, 1);

/**
 * Brush-painted effects, drawn on an upright plane round the target's feet. The view shows upright planes and the
 * ground without foreshortening, so what is painted here is what is seen.
 */
function paintEffect(
  kind: EffectKind,
  group: THREE.Group,
  from: THREE.Vector3,
  to: THREE.Vector3,
  flip = false,
): ((t: number, now: number) => void) | undefined {
  const baseMirror = from.x > to.x || (Math.abs(from.x - to.x) < 1e-3 && from.z > to.z);
  const mirrored = flip ? !baseMirror : baseMirror;
  switch (kind) {
    case 'slash': {
      // Crisp calligraphy arc slicing cleanly across shoulder-to-hip, with a trailing hairline
      const cut = addStroke(group, arc(-0.72, 0.22, 1.16, 1.06, 1.42, -0.14), 0.44, '#fbf4e2');
      const hair = addStroke(group, arc(-0.7, 0.24, 1.3, 1.18, 1.46, -0.1, 22), 0.12, '#efe5cb', '#2b2420', 58);
      const flecks = addBlot(group, 0.78, '#2b2420');
      flecks.position.set(0.12, 0.62, 0);
      group.scale.x = mirrored ? -1 : 1;
      return (t) => {
        cut.draw(within(t, 0.36, 0.94), within(t, 0, 0.4), fade(t, 0.58));
        hair.draw(within(t, 0.42, 0.96), within(t, 0.05, 0.45), fade(t, 0.55) * 0.75);
        flecks.scale.setScalar(0.35 + within(t, 0.24, 0.78) * 0.85);
        flecks.material.opacity = t < 0.24 ? 0 : fade(t, 0.45) * 0.78;
      };
    }
    case 'crit_slash': {
      // Dramatic crossed calligraphy strikes: golden-ivory primary sweep + vermilion counter-cut + ink burst
      const mainCut = addStroke(group, arc(-0.74, 0.2, 1.32, 1.2, 1.48, -0.18), 0.54, '#fff6d6', '#241a16', 62);
      const crossCut = addStroke(
        group,
        arc(0.74, 0.22, 1.24, 1.14, Math.PI - 1.42, Math.PI + 0.16),
        0.4,
        '#e8563f',
        '#241816',
        64,
      );
      const inkBurst = addBlot(group, 1.3, '#241a16', 59);
      const crimsonBurst = addBlot(group, 0.92, '#c83b2b', 60);
      inkBurst.position.set(0.02, 0.66, 0);
      crimsonBurst.position.set(-0.04, 0.68, 0);
      group.scale.x = mirrored ? -1 : 1;
      return (t) => {
        mainCut.draw(within(t, 0.36, 0.92), within(t, 0, 0.34), fade(t, 0.6));
        crossCut.draw(within(t, 0.48, 0.98), within(t, 0.12, 0.46), fade(t, 0.65));
        const b = within(t, 0.14, 0.68);
        inkBurst.scale.setScalar(0.35 + b * 1.05);
        inkBurst.material.opacity = t < 0.14 ? 0 : fade(t, 0.46) * 0.82;
        crimsonBurst.scale.setScalar(0.3 + within(t, 0.2, 0.72) * 0.95);
        crimsonBurst.material.opacity = t < 0.2 ? 0 : fade(t, 0.48) * 0.72;
      };
    }
    case 'thrust': {
      // Directional piercing spear lance oriented along the screen-space attack vector
      const spear = new THREE.Group();
      spear.position.set(0, 0.64, 0);
      const dx = to.x - from.x;
      const dy = to.y - from.y - (to.z - from.z);
      spear.rotation.z = Math.hypot(dx, dy) > 1e-3 ? Math.atan2(dy, dx) : mirrored ? Math.PI : 0;
      group.add(spear);

      const lance = addStroke(spear, subdivide([[-1.2, 0], [0.85, 0]], 12), 0.34, '#f8f2e0', '#2b2420', 61);
      const wakeTop = addStroke(spear, subdivide([[-1.0, 0.26], [0.5, 0.09]], 8), 0.1, '#dce7ea', '#43525d', 59);
      const wakeBot = addStroke(spear, subdivide([[-1.0, -0.26], [0.5, -0.09]], 8), 0.1, '#dce7ea', '#43525d', 59);
      const impact = addBlot(spear, 0.72, '#2b2420', 60);
      impact.position.set(0.32, 0, 0);
      return (t) => {
        lance.draw(within(t, 0.34, 0.88), within(t, 0, 0.34), fade(t, 0.56));
        const wakeAlpha = fade(t, 0.5) * 0.78;
        wakeTop.draw(within(t, 0.38, 0.9), within(t, 0.04, 0.4), wakeAlpha);
        wakeBot.draw(within(t, 0.38, 0.9), within(t, 0.04, 0.4), wakeAlpha);
        impact.scale.setScalar(0.3 + within(t, 0.22, 0.75) * 0.85);
        impact.material.opacity = t < 0.22 ? 0 : fade(t, 0.44) * 0.8;
      };
    }
    case 'hit_spark': {
      // Compact calligraphy starburst for arrow & crisp weapon impacts
      const center = new THREE.Group();
      center.position.set(0, 0.66, 0);
      group.add(center);
      const baseAngle = Math.random() * Math.PI * 2;
      const ticks = [0, 1, 2].map((i) => {
        const a = baseAngle + i * ((Math.PI * 2) / 3) + (Math.random() - 0.5) * 0.35;
        const pts = subdivide(
          [
            [Math.cos(a) * 0.08, Math.sin(a) * 0.08],
            [Math.cos(a) * 0.68, Math.sin(a) * 0.68],
          ],
          5,
        );
        return addStroke(center, pts, 0.16, '#fff4cf', '#2b2420', 61);
      });
      const blot = addBlot(center, 0.66, '#2b2420', 59);
      return (t) => {
        const alpha = fade(t, 0.45);
        ticks.forEach((tk) => tk.draw(within(t, 0.3, 0.95), within(t, 0, 0.38), alpha));
        blot.scale.setScalar(0.35 + within(t, 0.05, 0.65) * 0.8);
        blot.material.opacity = fade(t, 0.38) * 0.78;
      };
    }
    case 'thunder': {
      const jag: Point[] = subdivide(
        [
          [0.35, 4.6],
          [-0.1, 3.7],
          [0.28, 3.2],
          [-0.3, 2.2],
          [0.16, 1.75],
          [-0.12, 0.95],
          [0.1, 0.7],
          [0, 0.1],
        ],
        3,
      );
      const branch = subdivide(
        [
          [-0.3, 2.2],
          [-0.62, 1.85],
          [-0.5, 1.6],
          [-0.95, 1.15],
        ],
        2,
      );
      const bolt = addStroke(group, jag, 0.4, '#f4faff', '#34506e');
      const fork = addStroke(group, branch, 0.2, '#e3f1ff', '#34506e');
      const mark = addBlot(group, 1.5, '#34506e');
      mark.position.y = 0.15;
      return (t) => {
        const flash = t > 0.3 && t < 0.42 ? 0.22 : fade(t, 0.55);
        bolt.draw(0, within(t, 0, 0.18), flash);
        fork.draw(0, within(t, 0.1, 0.25), flash);
        mark.scale.setScalar(0.3 + within(t, 0.12, 0.5) * 0.85);
        mark.material.opacity = t < 0.12 ? 0 : fade(t, 0.5) * 0.8;
      };
    }
    case 'water': {
      const waves = [
        addStroke(group, arc(0.1, 0.52, 0.88, 0.12, 3.5, -2.6), 0.38, '#e9f4f4', '#2c5f80'),
        addStroke(group, arc(-0.34, 0.26, 0.64, 0.1, 3.4, -2.4), 0.28, '#8fc0cf', '#2c5f80'),
      ];
      const spray = addBlot(group, 1.5, '#eaf5f5');
      spray.position.set(0.1, 0.78, 0);
      return (t) => {
        waves.forEach((w, i) => w.draw(within(t, 0.6, 1.2), within(t, i * 0.1, 0.55 + i * 0.1), fade(t, 0.65)));
        spray.position.y = 0.62 + t * 0.36;
        spray.scale.setScalar(0.4 + t * 0.85);
        spray.material.opacity = t < 0.22 ? 0 : fade(t, 0.5) * 0.8;
      };
    }
    case 'wind': {
      const gusts = [0.2, 0.62, 1.08].map((y, i) => {
        const curl = arc(0.45 - i * 0.2, y + 0.17, 0.17, 0.05, -Math.PI / 2, Math.PI * 1.2, 18);
        const run = curve(18, (u) => [-1.15 + u * (1.6 - i * 0.2), y + Math.sin(u * Math.PI) * 0.12 * (1 - u)] as Point);
        return addStroke(group, [...run, ...curl.slice(1)], 0.2 - i * 0.02, '#eff6ea', '#5d7d6d');
      });
      group.scale.x = mirrored ? -1 : 1;
      return (t) => gusts.forEach((g, i) => g.draw(within(t, 0.45 + i * 0.05, 1.05), within(t, i * 0.1, 0.5 + i * 0.1), fade(t, 0.75)));
    }
    case 'earth': {
      const drop = addStroke(group, subdivide([[0.12, 2.3], [0, 0.15]], 8), 0.36, '#7a5c3d', '#2b211a', 60);
      const dust = addBlot(group, 1.75, '#8b6a45');
      const stones = Array.from({ length: 6 }, (_, i) => {
        const stone = addBlot(group, 0.34 + (i % 3) * 0.1, i % 2 ? '#4a3a2b' : '#6d5439');
        const baseRot = stone.rotation.z;
        return { stone, vx: (i - 2.5) * 0.32, vy: 1.3 + ((i * 7) % 4) * 0.3, baseRot, spin: (i % 2 ? 1 : -1) * (3 + i * 0.6) };
      });
      dust.position.y = 0.2;
      return (t) => {
        drop.draw(within(t, 0.14, 0.34), within(t, 0, 0.16), fade(t, 0.2) * 0.85);
        dust.scale.setScalar(0.4 + t * 0.92);
        dust.material.opacity = fade(t, 0.35) * 0.8;
        for (const { stone, vx, vy, baseRot, spin } of stones) {
          stone.position.set(vx * t * 1.6, 0.15 + vy * t * 2 - 2.6 * t * t, 0);
          stone.rotation.z = baseRot + spin * t;
          stone.material.opacity = fade(t);
        }
      };
    }
    case 'debuff': {
      const smoke = [-0.32, 0.3, 0].map((x, i) => {
        const puff = addBlot(group, 0.95, i === 1 ? '#6a5480' : '#3b3048');
        const baseY = 0.35 + i * 0.3;
        puff.position.set(x, baseY, 0);
        return { puff, baseY };
      });
      const coil = addStroke(group, arc(0, 0.62, 0.66, 0.14, -1.2, 6.6), 0.2, '#9b86b0', '#2f2639');
      return (t) => {
        smoke.forEach(({ puff, baseY }, i) => {
          const rise = within(t, i * 0.1, 1);
          puff.scale.setScalar(0.4 + rise * 0.9);
          puff.position.y = baseY + rise * 0.42;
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
      const embers = [-0.26, 0.06, 0.28].map((ex, i) => {
        const spark = addBlot(group, 0.22 + (i % 2) * 0.08, i === 1 ? '#ffdc7a' : '#ff8a3d', 58);
        return { spark, ex, drift: (i - 1) * 0.22, delay: i * 0.12 };
      });
      setLight('#ff7e30', 3.6, 6.5, 0.9, (t) => (1 - t) * (0.85 + 0.15 * Math.sin(t * 28)));
      tick = (t, now) => {
        const s = 0.6 + Math.min(1, t * 3) * 0.4 + Math.sin(now * 0.03 + x * 2) * 0.05;
        flame.scale.setScalar(s);
        flame.position.y = 0.75 * s;
        flameMat.opacity = Math.min(1, (1 - t) * 3);
        for (const { spark, ex, drift, delay } of embers) {
          const u = within(t, delay, 0.95);
          spark.position.set(ex + drift * u, 0.35 + u * 1.45, 0.02);
          spark.scale.setScalar(1 - u * 0.5);
          spark.material.opacity = u > 0 ? Math.sin(u * Math.PI) * 0.85 : 0;
        }
      };
      break;
    }
    case 'arrow': {
      addPicture(group, arrowTexture(), 0.95, 0.18, '#ffffff', 61);
      // Tapered ink wind-streak anchored at the fletching (u=0 solid -> u=1 dry hairs trailing behind)
      const trail = addStroke(group, subdivide([[-0.38, 0], [-1.45, 0]], 6), 0.13, '#f7f1e1', '#5a5046', 59);
      const lob = Math.min(0.95, from.distanceTo(to) * 0.1);
      tick = (t) => {
        group.position.lerpVectors(from, to, t);
        group.position.y += 0.65 + Math.sin(t * Math.PI) * lob;
        // Points where it is flying on screen: a step away from the viewer and a step up look the same
        const rise = to.y - from.y - (to.z - from.z) + Math.cos(t * Math.PI) * Math.PI * lob;
        group.rotation.z = Math.atan2(rise, to.x - from.x);
        const trailAlpha = Math.sin(Math.min(1, t) * Math.PI) * 0.78;
        const trailLen = Math.min(within(t, 0, 0.2), 1 - within(t, 0.74, 1));
        trail.draw(0, trailLen, trailAlpha);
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
      group.position.copy(pivot);
      light = { color: '#ff9640', intensity: 5.5, distance: 7.5, pos: pivot.clone() };
      tick = (t) => {
        group.scale.setScalar(0.72 + t * 0.95);
        blastMat.opacity = Math.min(1, (1 - t) * 2.5);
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
        light?.pos.copy(group.position);
      };
      break;
    }
    default: {
      if (kind === 'thunder') {
        setLight('#a8dcff', 7.5, 8.5, 1.3, (t) => (t > 0.3 && t < 0.42 ? 0.18 : 1 - t));
      } else if (kind === 'crit_slash') {
        setLight('#ffb85c', 5.2, 6.8, 0.9, (t) => Math.max(0, 1 - t * 1.4));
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
      tick = paintEffect(kind, picture, from, to, flip) ?? (() => {});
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
