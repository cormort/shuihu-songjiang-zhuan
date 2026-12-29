import * as THREE from 'three';
import { VisualEffect } from './renderTypes';
import { addMesh } from './hd2dUtils';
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
}

const RING_COLOR: Partial<Record<EffectKind, string>> = {
  slash: '#fff2b2',
  water: '#4cc3ff',
  wind: '#98f5c4',
  earth: '#c4935a',
  debuff: '#c77dff',
};

const glow = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity });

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
    case 'thunder': {
      const bolt = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, y + 4.8, z),
        new THREE.Vector3(x - 0.25, y + 2.9, z + 0.1),
        new THREE.Vector3(x + 0.22, y + 1.6, z - 0.1),
        new THREE.Vector3(x, y + 0.2, z),
      ]);
      group.add(new THREE.Line(bolt, new THREE.LineBasicMaterial({ color: '#dff2ff' })));
      addMesh(group, new THREE.SphereGeometry(0.48, 10, 10), glow('#b5e3ff', 0.85), [x, y + 0.55, z]);
      addLight('#a8dcff', 7.5, 8, 1.3);
      break;
    }
    case 'arrow':
      addMesh(
        group,
        new THREE.BoxGeometry(0.48, 0.06, 0.06),
        new THREE.MeshBasicMaterial({ color: '#ffe58f' }),
        [0, 0, 0],
      );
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
    case 'heal':
    case 'buff': {
      const mat = glow(kind === 'heal' ? '#5ef28e' : '#ffe066', 0.65);
      mat.side = THREE.DoubleSide;
      addMesh(group, new THREE.CylinderGeometry(0.38, 0.38, 1.6, 14, 1, true), mat, [x, y + 0.8, z]);
      addLight(kind === 'heal' ? '#4de880' : '#ffd43b', 4.5, 5.5, 0.9);
      break;
    }
    default: {
      const ring = addMesh(
        group,
        new THREE.TorusGeometry(0.38, 0.06, 8, 18),
        glow(RING_COLOR[kind] ?? '#fff', 0.92),
        [x, y + 0.6, z],
      );
      ring.rotation.x = kind === 'slash' ? 0.5 : Math.PI / 2;
    }
  }
  return { kind, group, light, baseIntensity, from, to, bornAt, duration };
}

/** Advances an effect; returns false once it has finished. */
export function updateEffect(fx: ActiveEffect, now: number): boolean {
  const progress = (now - fx.bornAt) / fx.duration;
  if (progress >= 1) return false;
  const t = Math.max(0, progress);
  if (fx.kind === 'fireboat') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
  } else if (fx.kind === 'shell') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
    fx.group.position.x -= 0.7 * (1 - t); // leaves from the muzzle, not the carriage
    fx.group.position.y +=
      0.8 * (1 - t) + Math.sin(t * Math.PI) * (1.4 + (Math.abs(fx.to.x * 7 + fx.to.z * 5) % 6) * 0.4);
  } else if (fx.kind === 'arrow') {
    fx.group.position.lerpVectors(fx.from, fx.to, t);
    fx.group.position.y += 0.65 + Math.sin(t * Math.PI) * 0.95;
    fx.group.rotation.y = -Math.atan2(fx.to.z - fx.from.z, fx.to.x - fx.from.x);
  } else if (fx.kind === 'muzzle') {
    const scale = 0.72 + t * 0.95;
    fx.group.scale.setScalar(scale);
    ((fx.group.children[0] as THREE.Mesh).material as THREE.Material).opacity = Math.min(1, (1 - t) * 2.5);
  } else {
    const scale =
      fx.kind === 'fire'
        ? 0.6 + Math.min(1, t * 3) * 0.4 + Math.sin(now * 0.03 + fx.to.x * 2) * 0.05
        : 0.72 + t * 1.15;
    // The meshes sit at world positions, so shift the group to grow around the target tile
    fx.group.scale.setScalar(scale);
    fx.group.position.copy(fx.to).multiplyScalar(1 - scale);
    if (fx.kind === 'fire') {
      ((fx.group.children[0] as THREE.Mesh).material as THREE.Material).opacity = Math.min(1, (1 - t) * 3);
    }
    if (fx.light) fx.light.intensity = fx.baseIntensity * (1 - t);
  }
  return true;
}
