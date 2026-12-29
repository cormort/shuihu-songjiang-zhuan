import { Minimap } from './minimap';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BattleUnit, Faction } from '../types/game';
import { GridPoint } from '../engine/pathfinding';
import { BattleRenderState, FloatingText, MovingSpriteAnim } from './battleCanvas';
import { releaseHD2DTextures } from './hd2dAssets';
import { ActiveEffect, createEffect, EffectKind, updateEffect } from './hd2dEffects';
import { drawFloatingText, drawUnitHud, ScreenPoint } from './hd2dHud';
import { buildDiorama, fadeTrees, Diorama, WEATHER_LOOK } from './hd2dMap';
import { buildPaintedDiorama, propTexture } from './paintedMap';
import { HD2DPostShader } from './hd2dShaders';
import { getHD2DUnitTexture, getUnitPlaneSize } from './hd2dUnits';
import { addMesh, disposeTree } from './hd2dUtils';

// Looking down at 45 deg shrinks ground depth and upright height by the same factor. Squashing the
// view by that factor too makes tiles exact squares while units, trees and houses stay full height.
const CAM_SQUASH = Math.SQRT1_2;
const CAM_OFFSET = 10;
const WATERLINE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02);
/** Tile size on screen a battle opens with; large maps are then panned rather than shrunk to fit. */
const DEFAULT_TILE_PX = 96;

const RING_COLOR: Record<Faction, string> = { player: '#4aa3ff', ally: '#5cd65c', enemy: '#ff4d4d' };

interface UnitSpriteRecord {
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  ringMaterial: THREE.MeshBasicMaterial;
  lastFrame: 0 | 1;
  lastFlipX: boolean;
}

export class HD2DBattleRenderer {
  private hostEl: HTMLElement;
  private webglCanvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private hd2dPass: ShaderPass;
  private outputPass: OutputPass;

  private mapGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private unitGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private atmosGroup = new THREE.Group();
  private cursorGroup = new THREE.Group();
  private escapeBeacon: THREE.Group | null = null;

  /** Built once from the first state; a battle never changes its map. */
  private diorama: Diorama | null = null;
  private unitRecords = new Map<string, UnitSpriteRecord>();
  private mapW = 0;
  private mapH = 0;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  private targetZoom = 1;
  /** Map point (x, z) in the middle of the view, and where it is easing to. */
  private pan = new THREE.Vector2();
  private targetPan = new THREE.Vector2();

  private state: BattleRenderState | null = null;
  private rafId = 0;
  private minimap: Minimap | null = null;
  private nextPhoto = 0;
  private floatingTexts: Array<Omit<FloatingText, 'id'>> = [];
  private effects: ActiveEffect[] = [];
  private movingAnim: MovingSpriteAnim | null = null;
  private shakeUntil = 0;
  private shakeStrength = 0;
  private lastHighlightSignature = '';
  private resizeObserver: ResizeObserver;

  private onTileClick: (pt: GridPoint, touch: boolean) => void;
  private onTileHover: (pt: GridPoint | null) => void;
  private onRightClick: () => void;

  constructor(
    hostEl: HTMLElement,
    handlers: {
      onTileClick: (pt: GridPoint, touch: boolean) => void;
      onTileHover: (pt: GridPoint | null) => void;
      onRightClick: () => void;
    },
  ) {
    this.hostEl = hostEl;
    this.onTileClick = handlers.onTileClick;
    this.onTileHover = handlers.onTileHover;
    this.onRightClick = handlers.onRightClick;

    this.hostEl.innerHTML = '';
    this.hostEl.style.position = 'relative';
    this.hostEl.style.overflow = 'hidden';

    this.webglCanvas = document.createElement('canvas');
    this.webglCanvas.id = 'battle-canvas';
    this.webglCanvas.style.width = '100%';
    this.webglCanvas.style.height = '100%';
    this.webglCanvas.style.display = 'block';
    this.hostEl.appendChild(this.webglCanvas);

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.inset = '0';
    this.overlayCanvas.style.width = '100%';
    this.overlayCanvas.style.height = '100%';
    this.overlayCanvas.style.pointerEvents = 'none';
    this.hostEl.appendChild(this.overlayCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;

    const initW = Math.max(640, this.hostEl.clientWidth || 960);
    const initH = Math.max(420, this.hostEl.clientHeight || 640);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.webglCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.localClippingEnabled = true; // hides swimmers below the waterline
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(initW, initH, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping; // keeps pixel-art colours true; ACES greys them
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#38303b', 0.016);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 110);
    this.scene.add(this.mapGroup, this.overlayGroup, this.unitGroup, this.fxGroup, this.atmosGroup);

    // Post-processing: Render -> UnrealBloom -> light rays and colour grading
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      0.22,
      0.5,
      1.1,
    );
    this.composer.addPass(this.bloomPass);

    this.hd2dPass = new ShaderPass(HD2DPostShader);
    this.composer.addPass(this.hd2dPass);
    // Applies the tone mapping, exposure and sRGB conversion configured on the renderer.
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.resize(initW, initH);
    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        this.resize(w, h);
      }
    });
    this.resizeObserver.observe(this.hostEl);

    this.bindInput();
  }

  private resize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.overlayCanvas.width = w;
    this.overlayCanvas.height = h;
    this.fitCamera();
  }

  /** Fits the whole map on screen as square tiles, with room for tall props above and the control bar below. */
  private fitCamera() {
    const top = this.mapH / 2 + 1;
    const bottom = this.mapH / 2 + 1.2;
    const aspect = this.overlayCanvas.width / this.overlayCanvas.height;
    const spare = Math.max(0, (this.mapW + 0.4) / aspect - top - bottom) / 2;
    const halfW = ((top + bottom + 2 * spare) * aspect) / 2;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = (top + spare) * CAM_SQUASH;
    this.camera.bottom = -(bottom + spare) * CAM_SQUASH;
    this.camera.updateProjectionMatrix();
  }

  resetCamera() {
    this.setZoom(DEFAULT_TILE_PX / this.tilePx(1));
  }

  private setZoom(zoom: number) {
    this.targetZoom = THREE.MathUtils.clamp(zoom, 1, 2.5);
  }

  attachMinimap(canvas: HTMLCanvasElement) {
    this.minimap = new Minimap(canvas, (x, y) => {
      this.targetPan.set((x - 0.5) * this.mapW, (y - 0.5) * this.mapH);
      this.clampPan();
    });
  }

  /** Photographs the empty field for the small map. */
  private photographField() {
    const groups = [this.unitGroup, this.overlayGroup, this.fxGroup, this.atmosGroup, this.cursorGroup];
    const zoom = this.camera.zoom;
    for (const g of groups) g.visible = false;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, CAM_OFFSET, CAM_OFFSET);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.composer.render();
    const [a, b] = [-1, 1].map((k) => new THREE.Vector3((k * this.mapW) / 2, 0, (k * this.mapH) / 2).project(this.camera));
    const { width, height } = this.webglCanvas;
    this.minimap!.paintField(this.webglCanvas, ((a.x + 1) / 2) * width, ((1 - a.y) / 2) * height, ((b.x - a.x) / 2) * width, ((a.y - b.y) / 2) * height);
    for (const g of groups) g.visible = true;
    this.camera.zoom = zoom;
  }

  private tilePx(zoom = this.camera.zoom): number {
    return (this.overlayCanvas.width * zoom) / (this.camera.right - this.camera.left);
  }

  /** Half the visible area, in tiles. */
  private viewHalf(zoom: number): THREE.Vector2 {
    return new THREE.Vector2(this.overlayCanvas.width, this.overlayCanvas.height).divideScalar(2 * this.tilePx(zoom));
  }

  /** Scrolls just enough to show a tile with some room around it. */
  revealTile(pt: GridPoint) {
    const { x, z } = this.gridToWorld(pt.x, pt.y);
    const room = this.viewHalf(this.targetZoom).subScalar(2).max(new THREE.Vector2());
    this.targetPan.x = THREE.MathUtils.clamp(this.targetPan.x, x - room.x, x + room.x);
    this.targetPan.y = THREE.MathUtils.clamp(this.targetPan.y, z - room.y, z + room.y);
  }

  /** Remembers where the camera looks; call the result to go back there. */
  holdView(): () => void {
    const view = this.targetPan.clone();
    return () => void this.targetPan.copy(view);
  }

  getTileScreenCoords(gx: number, gy: number): { clientX: number; clientY: number } | null {
    if (this.diorama?.tileHeights[gy]?.[gx] === undefined) return null;
    const world = this.gridToWorld(gx, gy);
    world.y += 0.1;
    const proj = world.project(this.camera);
    const rect = this.webglCanvas.getBoundingClientRect();
    return {
      clientX: rect.left + (proj.x * 0.5 + 0.5) * rect.width,
      clientY: rect.top + (-proj.y * 0.5 + 0.5) * rect.height,
    };
  }

  private gridToWorld(gx: number, gy: number): THREE.Vector3 {
    const h = this.diorama?.tileHeights[gy]?.[gx] ?? 0;
    return new THREE.Vector3(gx - (this.mapW - 1) / 2, h, gy - (this.mapH - 1) / 2);
  }

  private pickTileAtEvent(e: MouseEvent): GridPoint | null {
    const rect = this.webglCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.diorama?.tilePickMeshes ?? [], false);
    if (hits.length === 0) return null;
    const data = hits[0].object.userData as { tx: number; ty: number };
    return { x: data.tx, y: data.ty };
  }

  private bindInput() {
    // Fingers (or the mouse button) held down on the map, and how far they have travelled
    const held = new Map<number, { x: number; y: number }>();
    let dragged = 0;
    let touch = false;
    this.webglCanvas.addEventListener('pointerdown', (e) => {
      touch = e.pointerType !== 'mouse';
      if (e.isPrimary) {
        held.clear();
        dragged = 0;
      }
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const release = (e: PointerEvent) => held.delete(e.pointerId);
    this.webglCanvas.addEventListener('pointerup', release);
    this.webglCanvas.addEventListener('pointercancel', release);
    this.webglCanvas.addEventListener('pointermove', (e) => {
      const from = held.get(e.pointerId);
      if (!from || !(e.buttons & 1)) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragged += Math.abs(dx) + Math.abs(dy);
      if (other) {
        dragged = Infinity; // lifting the fingers after a pinch is no tap
        const before = Math.hypot(from.x - other.x, from.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        this.setZoom((this.targetZoom * after) / Math.max(1, before));
        this.camera.zoom = this.targetZoom;
      }
      if (dragged < (touch ? 14 : 6)) return; // a shaky click is still a click
      this.webglCanvas.setPointerCapture(e.pointerId);
      // Two fingers each carry half of the movement
      this.targetPan.x -= dx / this.tilePx() / held.size;
      this.targetPan.y -= dy / this.tilePx() / held.size;
      this.clampPan();
      this.pan.copy(this.targetPan);
    });
    this.webglCanvas.addEventListener('mousemove', (e) => {
      if (dragged >= 6 && e.buttons & 1) return;
      this.onTileHover(this.pickTileAtEvent(e));
    });
    this.webglCanvas.addEventListener('mouseleave', () => {
      this.onTileHover(null);
    });
    this.webglCanvas.addEventListener('click', (e) => {
      if (dragged >= (touch ? 14 : 6)) return;
      const pt = this.pickTileAtEvent(e);
      if (pt) this.onTileClick(pt, touch);
    });
    this.webglCanvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.onRightClick();
    });
    this.webglCanvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.setZoom(this.targetZoom - e.deltaY * 0.001);
      },
      { passive: false },
    );
  }

  private buildMap({ grid, weather, paintedMap, units, scenery }: BattleRenderState) {
    this.mapH = grid.length;
    this.mapW = grid[0].length;
    this.diorama = paintedMap
      ? buildPaintedDiorama(this.scene, this.mapGroup, this.atmosGroup, grid, weather, scenery)
      : buildDiorama(this.scene, this.mapGroup, this.atmosGroup, grid, weather);

    const look = WEATHER_LOOK[weather];
    this.hd2dPass.uniforms.uRayColor.value.set(look.ray);
    this.hd2dPass.uniforms.uRayIntensity.value = look.rayIntensity;

    this.buildCursor();
    this.fitCamera();
    this.resetCamera();
    this.camera.zoom = this.targetZoom;
    const lead = units.find((u) => u.faction === 'player');
    if (lead) this.revealTile(lead);
    this.clampPan();
    this.pan.copy(this.targetPan);
    this.updateCamera();
  }

  private buildCursor() {
    const mat = new THREE.MeshBasicMaterial({ color: '#fff3ad', transparent: true, opacity: 0.96 });
    const barX = new THREE.BoxGeometry(0.94, 0.05, 0.07);
    const barZ = new THREE.BoxGeometry(0.07, 0.05, 0.94);
    addMesh(this.cursorGroup, barX, mat, [0, 0.04, -0.45]);
    addMesh(this.cursorGroup, barX, mat, [0, 0.04, 0.45]);
    addMesh(this.cursorGroup, barZ, mat, [-0.45, 0.04, 0]);
    addMesh(this.cursorGroup, barZ, mat, [0.45, 0.04, 0]);
    this.cursorGroup.visible = false;
    this.scene.add(this.cursorGroup);
  }

  setState(state: BattleRenderState) {
    this.state = state;
    if (!this.diorama) this.buildMap(state);
    this.diorama?.spikes?.forEach((mat, key) => {
      const [x, y] = key.split(',').map(Number);
      if (mat.userData.mist) {
        mat.visible = state.grid[y][x] === 'mist';
        return;
      }
      // Other opened props stay in view; a gate is gone once it is open
      mat.visible = state.grid[y][x] === 'barrier' || !mat.userData.gate && (Boolean(state.actionTiles?.some((t) => t.x === x && t.y === y)) || Boolean(state.shownProps?.has(key)));
    });
    this.syncHighlights();
    this.syncUnits();
  }

  private syncHighlights() {
    if (!this.state) return;
    const { moveTiles, attackTiles, strategyTiles, aoePreviewTiles, previewPath, escapeTile, actionTiles = [], dangerTiles } = this.state;
    const sig = [
      [...moveTiles].join(';'),
      [...attackTiles].join(';'),
      [...strategyTiles].join(';'),
      [...aoePreviewTiles].join(';'),
      previewPath.map((p) => `${p.x},${p.y}`).join(';'),
      escapeTile ? `${escapeTile.x},${escapeTile.y}` : '',
      actionTiles.map((t) => `${t.x},${t.y}`).join(' '),
      [...(dangerTiles ?? [])].join(' '),
    ].join('|');
    if (sig === this.lastHighlightSignature) return;
    this.lastHighlightSignature = sig;

    disposeTree(this.overlayGroup);
    this.overlayGroup.clear();
    this.escapeBeacon = null;

    const addTileQuads = (tiles: Set<string>, color: string, opacity: number, yBoost = 0.025) => {
      for (const key of tiles) {
        const [tx, ty] = key.split(',').map(Number);
        const pos = this.gridToWorld(tx, ty);
        addMesh(
          this.overlayGroup,
          new THREE.PlaneGeometry(0.92, 0.92),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
          [pos.x, pos.y + yBoost, pos.z],
        ).rotation.x = -Math.PI / 2;
      }
    };
    if (dangerTiles) addTileQuads(dangerTiles, '#ff5a1f', 0.4, 0.02);
    addTileQuads(moveTiles, '#3b9eff', 0.24);
    addTileQuads(attackTiles, '#ff4742', 0.48);
    addTileQuads(strategyTiles, '#a855f7', 0.42);
    addTileQuads(aoePreviewTiles, '#ffd43b', 0.62, 0.04);

    if (previewPath.length > 1) {
      const pts = previewPath.map((pt) => {
        const w = this.gridToWorld(pt.x, pt.y);
        w.y += 0.12;
        return w;
      });
      this.overlayGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: '#ffe566' }),
        ),
      );
    }

    for (const beacon of [escapeTile, ...actionTiles]) {
      if (!beacon) continue;
      const pos = this.gridToWorld(beacon.x, beacon.y);
      const g = new THREE.Group();
      addMesh(
        g,
        new THREE.RingGeometry(0.32, 0.44, 24),
        new THREE.MeshBasicMaterial({ color: '#ffe066', side: THREE.DoubleSide }),
        [0, 0, 0],
      ).rotation.x = -Math.PI / 2;
      addMesh(
        g,
        new THREE.CylinderGeometry(0.28, 0.34, 1.5, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#ffd43b',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
        [0, 0.75, 0],
      );
      g.position.set(pos.x, pos.y + 0.04, pos.z);
      this.overlayGroup.add(g);
      this.escapeBeacon = g;
    }
  }

  private syncUnits() {
    if (!this.state) return;
    const aliveIds = new Set<string>();

    for (const unit of this.state.units) {
      if (!unit.alive) continue;
      aliveIds.add(unit.uid);

      let rec = this.unitRecords.get(unit.uid);
      if (!rec) {
        rec = this.createUnitRecord(unit);
        this.unitRecords.set(unit.uid, rec);
      }

      const swimming = Boolean(unit.afloat && this.state.grid[unit.y][unit.x] === 'water');
      const inBoat = swimming && Boolean(unit.isBoss);
      const [body] = rec.group.children;
      body.position.y = getUnitPlaneSize(unit)[1] / 2 - 0.04 - (swimming && !inBoat ? 0.62 : 0);
      rec.material.clippingPlanes = swimming && !inBoat ? [WATERLINE] : null;
      let boat = rec.group.getObjectByName('boat');
      if (inBoat && !boat) {
        const mat = new THREE.MeshBasicMaterial({ map: propTexture('boat'), transparent: true, depthWrite: false });
        boat = addMesh(rec.group, new THREE.PlaneGeometry(2, 0.9), mat, [0, 0.3, 0.3]);
        boat.name = 'boat';
      }
      if (boat) boat.visible = inBoat;

      const spent = unit.acted && unit.faction === 'player';
      rec.material.color.set(spent ? '#6e6e6e' : '#ffffff');
      rec.material.emissiveIntensity = spent ? 0.08 : 0.34;
      rec.ringMaterial.color.set(
        unit.uid === this.state.selectedUnitUid ? '#ffe066' : RING_COLOR[unit.faction],
      );
    }

    for (const [uid, rec] of this.unitRecords) {
      if (!aliveIds.has(uid)) {
        disposeTree(rec.group);
        this.unitGroup.remove(rec.group);
        this.unitRecords.delete(uid);
      }
    }
  }

  private createUnitRecord(unit: BattleUnit): UnitSpriteRecord {
    const group = new THREE.Group();
    const lastFlipX = unit.facing === 'left';
    const tex = getHD2DUnitTexture(unit, 0, lastFlipX);
    const material = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      alphaTest: 0.46,
      fog: false,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.02,
    });
    const [planeW, planeH] = getUnitPlaneSize(unit);
    addMesh(group, new THREE.PlaneGeometry(planeW, planeH), material, [0, planeH / 2 - 0.04, 0], 'c');

    // Soft contact shadow under the boots
    addMesh(
      group,
      new THREE.CircleGeometry(0.34, 16),
      new THREE.MeshBasicMaterial({ color: '#0a0705', transparent: true, opacity: 0.42, depthWrite: false }),
      [0, 0.015, 0],
    ).rotation.x = -Math.PI / 2;

    const ringMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    addMesh(group, new THREE.RingGeometry(0.34, 0.42, 24), ringMaterial, [0, 0.028, 0]).rotation.x = -Math.PI / 2;

    this.unitGroup.add(group);
    return { group, material, ringMaterial, lastFrame: 0, lastFlipX };
  }

  start() {
    if (this.rafId) return;
    const loop = (now: number) => {
      this.renderFrame(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.resizeObserver.disconnect();
    disposeTree(this.scene);
    releaseHD2DTextures();
    this.bloomPass.dispose();
    this.hd2dPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  spawnFloatingText(tx: number, ty: number, text: string, color = '#fff', scale = 1) {
    this.floatingTexts.push({
      x: tx,
      y: ty,
      text,
      color,
      bornAt: performance.now(),
      duration: 1100,
      scale,
    });
  }

  spawnEffect(kind: EffectKind, fromTile: GridPoint, toTile: GridPoint, duration = 480) {
    this.revealTile(toTile);
    const fx = createEffect(
      kind,
      this.gridToWorld(fromTile.x, fromTile.y),
      this.gridToWorld(toTile.x, toTile.y),
      performance.now(),
      duration,
    );
    this.fxGroup.add(fx.group);
    this.effects.push(fx);
  }

  triggerShake(strength = 6, durationMs = 240) {
    this.shakeStrength = strength * 0.03;
    this.shakeUntil = performance.now() + durationMs;
  }

  animateMove(unitUid: string, path: GridPoint[], msPerTile = 85): Promise<void> {
    if (path.length <= 1) return Promise.resolve();
    this.revealTile(path[path.length - 1]);
    return new Promise((resolve) => {
      this.movingAnim = {
        unitUid,
        path,
        startedAt: performance.now(),
        msPerTile,
        resolve,
      };
    });
  }

  /** Keeps the view on the map. */
  private clampPan() {
    const half = this.viewHalf(this.targetZoom);
    const maxX = Math.max(0, (this.mapW + 0.4) / 2 - half.x);
    const maxY = Math.max(0, (this.mapH + 2.2) / 2 - half.y);
    this.targetPan.x = THREE.MathUtils.clamp(this.targetPan.x, -maxX, maxX);
    this.targetPan.y = THREE.MathUtils.clamp(this.targetPan.y, -maxY, maxY);
  }

  private updateCamera() {
    this.camera.zoom += (this.targetZoom - this.camera.zoom) * 0.12;
    this.clampPan();
    this.pan.lerp(this.targetPan, 0.12);
    this.camera.updateProjectionMatrix();

    const shaking = performance.now() < this.shakeUntil;
    const shakeX = shaking ? (Math.random() - 0.5) * this.shakeStrength : 0;
    const shakeY = shaking ? (Math.random() - 0.5) * this.shakeStrength : 0;

    this.camera.position.set(this.pan.x + shakeX, CAM_OFFSET + shakeY, this.pan.y + CAM_OFFSET);
    this.camera.lookAt(this.pan.x, 0, this.pan.y);
  }

  private renderFrame(now: number) {
    if (!this.state || !this.diorama) return;
    // Pictures load late and events change the field, so the photograph is retaken now and then
    if (this.minimap && now > this.nextPhoto) {
      this.nextPhoto = now + 2000;
      this.photographField();
    }
    this.updateCamera();
    this.animateScenery(this.diorama, now);
    this.updateCursor(this.state.hoverTile, now);
    const anchors = this.updateUnits(this.state.units, now);
    this.effects = this.effects.filter((fx) => {
      const active = updateEffect(fx, now);
      if (!active) {
        disposeTree(fx.group);
        this.fxGroup.remove(fx.group);
      }
      return active;
    });

    this.composer.render();
    this.drawHud(this.state.units, anchors, now);
    const half = this.viewHalf(this.camera.zoom);
    this.minimap?.draw({
      mapW: this.mapW,
      mapH: this.mapH,
      view: { x: this.mapW / 2 + this.pan.x - half.x, y: this.mapH / 2 + this.pan.y - half.y, w: half.x * 2, h: half.y * 2 },
      units: this.state.units,
      selectedUid: this.state.selectedUnitUid,
    });
  }

  private animateScenery(diorama: Diorama, now: number) {
    const tSec = now * 0.001;
    this.hd2dPass.uniforms.uTime.value = tSec;
    if (diorama.water) diorama.water.uniforms.uTime.value = tSec;
    if (this.escapeBeacon) this.escapeBeacon.rotation.y = tSec * 1.5;

    for (const torch of diorama.torches) {
      const flicker = Math.sin(now * 0.01 + torch.phase) * 0.35 + Math.sin(now * 0.022 + torch.phase) * 0.2;
      torch.light.intensity = torch.baseIntensity + flicker;
      torch.flame.scale.setScalar(0.94 + flicker * 0.14);
    }

    const halfW = this.mapW * 0.65;
    const halfH = this.mapH * 0.65;
    for (const { mesh, vel } of diorama.particles) {
      const p = mesh.position.add(vel);
      if (p.y < -0.2) p.y = 4.6;
      if (p.y > 4.8) p.y = 0.3;
      if (p.x > halfW) p.x = -halfW;
      if (p.x < -halfW) p.x = halfW;
      if (p.z > halfH) p.z = -halfH;
      if (p.z < -halfH) p.z = halfH;
    }
  }

  private updateCursor(tile: GridPoint | null, now: number) {
    this.cursorGroup.visible = tile !== null;
    if (!tile) return;
    const pos = this.gridToWorld(tile.x, tile.y);
    this.cursorGroup.position.set(pos.x, pos.y + 0.03 + Math.sin(now * 0.008) * 0.025, pos.z);
  }

  /** Moves and animates unit sprites; returns where each unit's feet land on the overlay canvas. */
  private updateUnits(units: BattleUnit[], now: number): Map<string, ScreenPoint> {
    const anchors = new Map<string, ScreenPoint>();
    const seeThrough = new Set<string>();
    const idleFrame: 0 | 1 = Math.floor(now / 360) % 2 === 0 ? 0 : 1;

    for (const unit of units) {
      const rec = this.unitRecords.get(unit.uid);
      if (!unit.alive || !rec) continue;

      const pos = this.unitPosition(unit, now);
      rec.group.position.copy(pos);
      // The unit's own tile, and the one between it and the camera
      const tx = Math.round(pos.x + (this.mapW - 1) / 2);
      const ty = Math.round(pos.z + (this.mapH - 1) / 2);
      seeThrough.add(`${tx},${ty}`);
      seeThrough.add(`${tx},${ty + 1}`);

      const frame = unit.acted && unit.faction === 'player' ? 0 : idleFrame;
      const flipX = unit.facing === 'left';
      if (rec.lastFrame !== frame || rec.lastFlipX !== flipX) {
        rec.lastFrame = frame;
        rec.lastFlipX = flipX;
        rec.material.map = rec.material.emissiveMap = getHD2DUnitTexture(unit, frame, flipX);
      }

      pos.y += 0.04;
      anchors.set(unit.uid, this.toOverlay(pos));
    }
    this.diorama?.treeMats.forEach((mats, key) => fadeTrees(mats, seeThrough.has(key)));
    return anchors;
  }

  /** World position of a unit, following its hop animation while it moves. */
  private unitPosition(unit: BattleUnit, now: number): THREE.Vector3 {
    const anim = this.movingAnim;
    if (anim?.unitUid !== unit.uid) return this.gridToWorld(unit.x, unit.y);

    const progress = Math.max(0, now - anim.startedAt) / anim.msPerTile;
    const lastSeg = anim.path.length - 1;
    if (progress >= lastSeg) {
      this.movingAnim = null;
      anim.resolve();
      // unit.x/y are only updated after resolve(), so hold the destination for this frame.
      const end = anim.path[lastSeg];
      return this.gridToWorld(end.x, end.y);
    }
    const seg = Math.floor(progress);
    const t = progress - seg;
    const a = anim.path[seg];
    const b = anim.path[seg + 1];
    const pos = this.gridToWorld(a.x, a.y).lerp(this.gridToWorld(b.x, b.y), t);
    pos.y += Math.sin(t * Math.PI) * 0.25;
    return pos;
  }

  /** Projects a world position (mutating it) to overlay-canvas pixels. */
  private toOverlay(world: THREE.Vector3): ScreenPoint {
    world.project(this.camera);
    return {
      sx: (world.x * 0.5 + 0.5) * this.overlayCanvas.width,
      sy: (-world.y * 0.5 + 0.5) * this.overlayCanvas.height,
    };
  }

  private drawHud(units: BattleUnit[], anchors: Map<string, ScreenPoint>, now: number) {
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    for (const unit of units) {
      const anchor = anchors.get(unit.uid);
      if (anchor) drawUnitHud(ctx, unit, anchor);
    }

    this.floatingTexts = this.floatingTexts.filter((ft) => now - ft.bornAt < ft.duration);
    for (const ft of this.floatingTexts) {
      const world = this.gridToWorld(ft.x, ft.y);
      world.y += 1.25;
      const t = Math.max(0, (now - ft.bornAt) / ft.duration);
      drawFloatingText(ctx, ft, t, this.toOverlay(world));
    }
  }
}
