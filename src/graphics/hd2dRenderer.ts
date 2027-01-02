import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BattleUnit, Faction } from '../types/game';
import { GridPoint } from '../engine/pathfinding';
import { BattleRenderState, FloatingText, MovingSpriteAnim } from './renderTypes';
import { Minimap } from './minimap';
import { releaseHD2DTextures } from './hd2dAssets';
import { qiWarmUp } from './qiFx';
import { ActiveEffect, createEffect, EffectKind, updateEffect } from './hd2dEffects';
import { drawFloatingText, drawUnitHud, ScreenPoint } from './hd2dHud';
import { buildChestSparkles, Diorama, fadeTree, updateParticles, WEATHER_LOOK } from './hd2dMap';
import { buildPaintedDiorama, propTexture } from './paintedMap';
import { HD2DPostShader } from './hd2dShaders';
import { getHD2DUnitTexture, getUnitPlaneSize } from './hd2dUnits';
import { addMesh, disposeTree } from './hd2dUtils';

// Looking down at 45 deg shrinks ground depth and upright height by the same factor. Squashing the
// view by that factor too makes tiles exact squares while units, trees and houses stay full height.
const CAM_SQUASH = Math.SQRT1_2;
const CAM_OFFSET = 10;
const WATERLINE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02);
const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
/** Tile size on screen a battle opens with; smaller values show more of the map with smaller units and props. */
const DEFAULT_TILE_PX = 60;
/** Target 30 FPS render cadence (32ms threshold aligns cleanly with 60Hz/120Hz rAF ticks without jitter). */
const MIN_FRAME_INTERVAL_MS = 32;

const RING_COLOR: Record<Faction, string> = { player: '#4aa3ff', ally: '#5cd65c', enemy: '#ff4d4d' };

interface UnitSpriteRecord {
  group: THREE.Group;
  body: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  ringMaterial: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  lastFrame: 0 | 1;
  lastFlipX: boolean;
  baseEmissiveIntensity: number;
  flashing: boolean;
}

type LungeStyle = 'melee' | 'spear' | 'bow';

type UnitMotion =
  | { kind: 'lunge'; style: LungeStyle; dirX: number; dirZ: number; bornAt: number; duration: number }
  | { kind: 'hit'; dirX: number; dirZ: number; isCrit: boolean; bornAt: number; duration: number }
  | { kind: 'dodge'; dirX: number; dirZ: number; bornAt: number; duration: number };

interface DyingUnit {
  group: THREE.Group;
  body: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseY: number;
  /** Which way a slain unit topples; 0 for one who leaves alive (rescued, surrendered, escaped) and only fades. */
  tiltDir: number;
  bornAt: number;
  duration: number;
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
  private pathGroup = new THREE.Group();
  private unitGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private atmosGroup = new THREE.Group();
  private cursorGroup = new THREE.Group();
  private chestGroup = new THREE.Group();
  private escapeBeacons: THREE.Group[] = [];

  /** Built once from the first state; a battle never changes its map. */
  private diorama: Diorama | null = null;
  private unitRecords = new Map<string, UnitSpriteRecord>();
  private mapW = 0;
  private mapH = 0;

  /** Logical CSS pixel viewport size & current DPR (cached to skip no-op resizes). */
  private viewW = 0;
  private viewH = 0;
  private viewDpr = 1;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private inputAbort = new AbortController();

  // Reusable scratch buffers to eliminate per-frame GC allocations
  private scratchVec3 = new THREE.Vector3();
  private scratchVec3B = new THREE.Vector3();
  private scratchVec2 = new THREE.Vector2();
  private scratchHit = new THREE.Vector3();
  private anchors = new Map<string, ScreenPoint>();
  private fadedMats = new Set<THREE.Material>();

  private targetZoom = 1;
  /** Map point (x, z) in the middle of the view, and where it is easing to. */
  private pan = new THREE.Vector2();
  private targetPan = new THREE.Vector2();

  private state: BattleRenderState | null = null;
  private rafId = 0;
  private lastFrameTime = 0;
  private disposed = false;

  private minimap: Minimap | null = null;
  private minimapDirty = true;
  private nextMinimapPhotoAllowed = 0;

  private floatingTexts: Array<Omit<FloatingText, 'id'>> = [];
  private effects: ActiveEffect[] = [];
  private fxLights: THREE.PointLight[] = [];
  private unitMotions = new Map<string, UnitMotion>();
  private dyingUnits: DyingUnit[] = [];
  private movingAnim: MovingSpriteAnim | null = null;
  private shakeUntil = 0;
  private shakeStrength = 0;
  private lastHighlightSignature = '';
  private lastPathSignature = '';
  private lastChestSignature = '';
  private chestSparkleMat: THREE.ShaderMaterial | null = null;
  private resizeObserver: ResizeObserver;

  private onTileClick: (pt: GridPoint, touch: boolean) => void;
  private onTileHover: (pt: GridPoint | null) => void;
  private onRightClick: () => void;
  private onAfterRender?: () => void;

  constructor(
    hostEl: HTMLElement,
    handlers: {
      onTileClick: (pt: GridPoint, touch: boolean) => void;
      onTileHover: (pt: GridPoint | null) => void;
      onRightClick: () => void;
      onAfterRender?: () => void;
    },
  ) {
    this.hostEl = hostEl;
    this.onTileClick = handlers.onTileClick;
    this.onTileHover = handlers.onTileHover;
    this.onRightClick = handlers.onRightClick;
    this.onAfterRender = handlers.onAfterRender;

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
    this.scene.add(
      this.mapGroup,
      this.overlayGroup,
      this.pathGroup,
      this.chestGroup,
      this.unitGroup,
      this.fxGroup,
      this.atmosGroup,
    );

    this.scene.add(qiWarmUp());
    // Pre-allocated PointLight pool prevents MeshStandardMaterial shader recompiles during combat VFX
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight('#ffffff', 0, 8);
      this.scene.add(pl);
      this.fxLights.push(pl);
    }

    // Post-processing: Render -> UnrealBloom -> light rays and colour grading
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.22, 0.5, 1.1);
    this.composer.addPass(this.bloomPass);

    this.hd2dPass = new ShaderPass(HD2DPostShader);
    this.composer.addPass(this.hd2dPass);
    // Applies the tone mapping, exposure and sRGB conversion configured on the renderer.
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.resize(initW, initH);
    this.resizeObserver = new ResizeObserver((entries) => {
      if (this.disposed) return;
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
    if (this.disposed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.viewW && h === this.viewH && dpr === this.viewDpr) return;
    this.viewW = w;
    this.viewH = h;
    this.viewDpr = dpr;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);

    // Crisp HiDPI HUD overlay backing store with logical CSS pixel coordinates
    this.overlayCanvas.width = Math.round(w * dpr);
    this.overlayCanvas.height = Math.round(h * dpr);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.fitCamera();
    this.minimapDirty = true;
  }

  /** Fits the whole map on screen as square tiles, with room for tall props above and the control bar below. */
  private fitCamera() {
    if (this.viewW <= 0 || this.viewH <= 0) return;
    const top = this.mapH / 2 + 1;
    const bottom = this.mapH / 2 + 1.2;
    const aspect = this.viewW / this.viewH;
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
    this.targetZoom = THREE.MathUtils.clamp(zoom, 1, 3.5);
  }

  attachMinimap(canvas: HTMLCanvasElement) {
    this.minimap?.dispose();
    this.minimap = new Minimap(canvas, (x, y) => {
      this.targetPan.set((x - 0.5) * this.mapW, (y - 0.5) * this.mapH);
      this.clampPan();
    });
    this.minimapDirty = true;
  }

  /** Photographs the empty field for the small map when dirty (asset load, prop change, resize). */
  private photographField() {
    if (!this.minimap || this.mapW <= 0 || this.mapH <= 0) return;
    const groups = [this.unitGroup, this.overlayGroup, this.pathGroup, this.chestGroup, this.fxGroup, this.atmosGroup, this.cursorGroup];
    const zoom = this.camera.zoom;
    for (const g of groups) g.visible = false;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, CAM_OFFSET, CAM_OFFSET);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.composer.render();

    const a = this.scratchVec3.set(-this.mapW / 2, 0, -this.mapH / 2).project(this.camera);
    const b = this.scratchVec3B.set(this.mapW / 2, 0, this.mapH / 2).project(this.camera);
    const { width, height } = this.webglCanvas;
    this.minimap.paintField(
      this.webglCanvas,
      ((a.x + 1) / 2) * width,
      ((1 - a.y) / 2) * height,
      ((b.x - a.x) / 2) * width,
      ((a.y - b.y) / 2) * height,
    );
    for (const g of groups) g.visible = true;
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }

  private tilePx(zoom = this.camera.zoom): number {
    const span = this.camera.right - this.camera.left;
    return span > 0 ? (this.viewW * zoom) / span : DEFAULT_TILE_PX;
  }

  /** Half the visible area, in tiles (writes into `out`). */
  private viewHalfInto(zoom: number, out: THREE.Vector2): THREE.Vector2 {
    const denom = 2 * this.tilePx(zoom);
    return out.set(this.viewW / denom, this.viewH / denom);
  }

  /** Scrolls just enough to show a tile with some room around it. */
  revealTile(pt: GridPoint) {
    const world = this.gridToWorldInto(pt.x, pt.y, this.scratchVec3);
    const half = this.viewHalfInto(this.targetZoom, this.scratchVec2);
    const roomX = Math.max(0, half.x - 2);
    const roomY = Math.max(0, half.y - 2);
    this.targetPan.x = THREE.MathUtils.clamp(this.targetPan.x, world.x - roomX, world.x + roomX);
    this.targetPan.y = THREE.MathUtils.clamp(this.targetPan.y, world.z - roomY, world.z + roomY);
  }

  /** Remembers where the camera looks; call the result to go back there. */
  holdView(): () => void {
    const view = this.targetPan.clone();
    return () => {
      if (!this.disposed) this.targetPan.copy(view);
    };
  }

  getTileScreenCoords(gx: number, gy: number): { clientX: number; clientY: number } | null {
    if (this.diorama?.tileHeights[gy]?.[gx] === undefined) return null;
    const world = this.gridToWorldInto(gx, gy, this.scratchVec3);
    world.y += 0.1;
    world.project(this.camera);
    const rect = this.webglCanvas.getBoundingClientRect();
    return {
      clientX: rect.left + (world.x * 0.5 + 0.5) * rect.width,
      clientY: rect.top + (-world.y * 0.5 + 0.5) * rect.height,
    };
  }

  /** Unit feet, head, and approximate half-width in CSS pixels relative to the host element. */
  getUnitScreenBounds(uid: string): { sx: number; sy: number; topY: number; halfW: number } | null {
    const rec = this.unitRecords.get(uid);
    const anchor = this.anchors.get(uid);
    if (!rec || !anchor || this.viewW <= 0 || this.viewH <= 0) return null;
    const { x, y, z } = rec.group.position;
    const bodyH = Math.max(1.2, rec.body.position.y * 2);
    const top = this.toOverlay(this.scratchVec3.set(x, y + bodyH, z));
    const side = this.toOverlay(this.scratchVec3.set(x + 0.55, y + 0.04, z));
    return {
      sx: anchor.sx,
      sy: anchor.sy,
      topY: top.sy,
      halfW: Math.max(18, Math.abs(side.sx - anchor.sx)),
    };
  }

  private gridToWorldInto(gx: number, gy: number, out: THREE.Vector3): THREE.Vector3 {
    const h = this.diorama?.tileHeights[gy]?.[gx] ?? 0;
    return out.set(gx - (this.mapW - 1) / 2, h, gy - (this.mapH - 1) / 2);
  }

  /** O(1) ground-plane intersection for flat painted maps (avoids raycasting 400+ invisible tile meshes). */
  private pickTileAtEvent(e: MouseEvent): GridPoint | null {
    if (!this.diorama || this.mapW <= 0 || this.mapH <= 0) return null;
    const rect = this.webglCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (!this.raycaster.ray.intersectPlane(GROUND_PLANE, this.scratchHit)) return null;
    const tx = Math.floor(this.scratchHit.x + this.mapW / 2);
    const ty = Math.floor(this.scratchHit.z + this.mapH / 2);
    if (tx < 0 || ty < 0 || tx >= this.mapW || ty >= this.mapH) return null;
    return { x: tx, y: ty };
  }

  private bindInput() {
    const { signal } = this.inputAbort;
    const held = new Map<number, { x: number; y: number }>();
    let dragged = 0;
    let touch = false;
    const dragThreshold = () => (touch ? 14 : 6);

    this.webglCanvas.addEventListener(
      'pointerdown',
      (e) => {
        touch = e.pointerType !== 'mouse';
        if (e.isPrimary) {
          held.clear();
          dragged = 0;
        }
        held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      },
      { signal },
    );

    const release = (e: PointerEvent) => held.delete(e.pointerId);
    this.webglCanvas.addEventListener('pointerup', release, { signal });
    this.webglCanvas.addEventListener('pointercancel', release, { signal });
    this.webglCanvas.addEventListener('lostpointercapture', release, { signal });

    this.webglCanvas.addEventListener(
      'pointermove',
      (e) => {
        const from = held.get(e.pointerId);
        if (!from || !(e.buttons & 1)) return;
        const dx = e.clientX - from.x;
        const dy = e.clientY - from.y;
        const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
        held.set(e.pointerId, { x: e.clientX, y: e.clientY });
        dragged += Math.abs(dx) + Math.abs(dy);
        if (other) {
          dragged = Infinity; // lifting the fingers after a pinch is no tap
          const before = Math.hypot(from.x - other.x, from.y - other.y);
          const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
          this.setZoom((this.targetZoom * after) / Math.max(1, before));
          this.camera.zoom = this.targetZoom;
          this.camera.updateProjectionMatrix();
        }
        if (dragged < dragThreshold()) return; // a shaky click is still a click
        if (!this.webglCanvas.hasPointerCapture(e.pointerId)) {
          try {
            this.webglCanvas.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic or non-capturable pointers
          }
        }
        const scale = this.tilePx() * held.size;
        this.targetPan.x -= dx / scale;
        this.targetPan.y -= dy / scale;
        this.clampPan();
        this.pan.copy(this.targetPan);
      },
      { signal },
    );

    this.webglCanvas.addEventListener(
      'mousemove',
      (e) => {
        if (dragged >= dragThreshold() && e.buttons & 1) return;
        this.onTileHover(this.pickTileAtEvent(e));
      },
      { signal },
    );

    this.webglCanvas.addEventListener(
      'mouseleave',
      () => {
        this.onTileHover(null);
      },
      { signal },
    );

    this.webglCanvas.addEventListener(
      'click',
      (e) => {
        if (e.button !== 0 || dragged >= dragThreshold()) return;
        const pt = this.pickTileAtEvent(e);
        if (pt) this.onTileClick(pt, touch);
      },
      { signal },
    );

    this.webglCanvas.addEventListener(
      'contextmenu',
      (e) => {
        e.preventDefault();
        this.onRightClick();
      },
      { signal },
    );

    this.webglCanvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.setZoom(this.targetZoom - e.deltaY * 0.001);
      },
      { passive: false, signal },
    );
  }

  private buildMap({ grid, weather, units, scenery }: BattleRenderState) {
    this.mapH = grid.length;
    this.mapW = grid[0].length;
    const maxTexSize = this.renderer.capabilities.maxTextureSize || 4096;
    this.diorama = buildPaintedDiorama(
      this.scene,
      this.mapGroup,
      this.atmosGroup,
      grid,
      weather,
      scenery,
      maxTexSize,
      () => {
        if (!this.disposed) this.minimapDirty = true;
      },
    );

    const look = WEATHER_LOOK[weather];
    this.hd2dPass.uniforms.uRayColor.value.set(look.ray);
    this.hd2dPass.uniforms.uRayIntensity.value = look.rayIntensity;

    this.buildCursor();
    this.fitCamera();
    this.resetCamera();
    this.camera.zoom = this.targetZoom;
    this.camera.updateProjectionMatrix();
    const lead = units.find((u) => u.faction === 'player');
    if (lead) this.revealTile(lead);
    this.clampPan();
    this.pan.copy(this.targetPan);
    this.updateCamera(0, performance.now());
    this.minimapDirty = true;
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
    if (this.disposed) return;
    this.state = state;
    if (!this.diorama) this.buildMap(state);

    let propVisibilityChanged = false;
    this.diorama?.spikes.forEach((mats, key) => {
      const comma = key.indexOf(',');
      const x = Number(key.slice(0, comma));
      const y = Number(key.slice(comma + 1));
      for (let i = 0; i < mats.length; i++) {
        const mat = mats[i];
        const nextVisible = mat.userData.mist
          ? state.grid[y][x] === 'mist'
          : state.grid[y][x] === 'barrier' ||
            (!mat.userData.gate &&
              (Boolean(state.actionTiles?.some((t) => t.x === x && t.y === y)) ||
                Boolean(state.shownProps?.has(key))));
        if (mat.visible !== nextVisible) {
          mat.visible = nextVisible;
          propVisibilityChanged = true;
        }
      }
    });
    if (propVisibilityChanged) this.minimapDirty = true;

    this.syncHighlights();
    this.syncChests();
    this.syncPreviewPath();
    this.syncUnits();
  }

  private syncHighlights() {
    if (!this.state) return;
    const { moveTiles, attackTiles, strategyTiles, aoePreviewTiles, escapeTile, actionTiles = [], dangerTiles } =
      this.state;
    const sig = [
      [...moveTiles].join(';'),
      [...attackTiles].join(';'),
      [...strategyTiles].join(';'),
      [...aoePreviewTiles].join(';'),
      escapeTile ? `${escapeTile.x},${escapeTile.y}` : '',
      actionTiles.map((t) => `${t.x},${t.y}`).join(' '),
      [...(dangerTiles ?? [])].join(' '),
    ].join('|');
    if (sig === this.lastHighlightSignature) return;
    this.lastHighlightSignature = sig;

    disposeTree(this.overlayGroup);
    this.overlayGroup.clear();
    this.escapeBeacons = [];

    // Share one PlaneGeometry and one MeshBasicMaterial per highlight layer
    const quadGeo = new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2);
    let usedQuad = false;
    const addTileQuads = (tiles: Set<string>, color: string, opacity: number, yBoost = 0.025) => {
      if (tiles.size === 0) return;
      usedQuad = true;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      for (const key of tiles) {
        const comma = key.indexOf(',');
        const tx = Number(key.slice(0, comma));
        const ty = Number(key.slice(comma + 1));
        const pos = this.gridToWorldInto(tx, ty, this.scratchVec3);
        addMesh(this.overlayGroup, quadGeo, mat, [pos.x, pos.y + yBoost, pos.z]);
      }
    };
    if (dangerTiles) addTileQuads(dangerTiles, '#ff5a1f', 0.4, 0.02);
    addTileQuads(moveTiles, '#3b9eff', 0.24);
    addTileQuads(attackTiles, '#ff4742', 0.48);
    addTileQuads(strategyTiles, '#a855f7', 0.42);
    addTileQuads(aoePreviewTiles, '#ffd43b', 0.62, 0.04);
    if (!usedQuad) quadGeo.dispose();

    const beacons = [escapeTile, ...actionTiles].filter((b): b is GridPoint => Boolean(b));
    if (beacons.length > 0) {
      const ringGeo = new THREE.RingGeometry(0.32, 0.44, 24).rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({ color: '#ffe066', side: THREE.DoubleSide });
      const cylGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.5, 16, 1, true);
      const cylMat = new THREE.MeshBasicMaterial({
        color: '#ffd43b',
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (const beacon of beacons) {
        const pos = this.gridToWorldInto(beacon.x, beacon.y, this.scratchVec3);
        const g = new THREE.Group();
        addMesh(g, ringGeo, ringMat, [0, 0, 0]);
        addMesh(g, cylGeo, cylMat, [0, 0.75, 0]);
        g.position.set(pos.x, pos.y + 0.04, pos.z);
        this.overlayGroup.add(g);
        this.escapeBeacons.push(g);
      }
    }
  }

  /** Builds or updates treasure chest meshes in their own group so tile highlight changes never rebuild or leak them. */
  private syncChests() {
    if (!this.state) return;
    const chests = this.state.chests ?? [];
    const sig = chests.map((c) => `${c.id}:${c.x},${c.y}:${c.opened ? 1 : 0}`).join(' ');
    if (sig === this.lastChestSignature) return;
    this.lastChestSignature = sig;

    disposeTree(this.chestGroup);
    this.chestGroup.clear();
    this.chestSparkleMat = null;
    if (chests.length === 0) return;

    const hasClosed = chests.some((c) => !c.opened);
    const hasOpened = chests.some((c) => c.opened);
    const closedPositions: Array<{ x: number; y: number; z: number }> = [];

    const bodyGeo = new THREE.BoxGeometry(0.38, 0.19, 0.26);
    const lidGeo = new THREE.BoxGeometry(0.4, 0.1, 0.28);
    const bandGeo = new THREE.BoxGeometry(0.4, 0.035, 0.28);
    const claspGeo = new THREE.BoxGeometry(0.07, 0.08, 0.045);

    const haloGeo = hasClosed ? new THREE.RingGeometry(0.24, 0.35, 20).rotateX(-Math.PI / 2) : null;
    const woodMat = hasClosed
      ? new THREE.MeshStandardMaterial({ color: '#6b3e1f', roughness: 0.7, metalness: 0.1 })
      : null;
    const goldMat = hasClosed
      ? new THREE.MeshStandardMaterial({
          color: '#e5b84b',
          emissive: '#8c6211',
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.75,
        })
      : null;
    const haloMat = hasClosed
      ? new THREE.MeshBasicMaterial({
          color: '#ffd43b',
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      : null;

    const woodOpenMat = hasOpened
      ? new THREE.MeshStandardMaterial({ color: '#472c1a', roughness: 0.85, metalness: 0.05 })
      : null;
    const goldDimMat = hasOpened
      ? new THREE.MeshStandardMaterial({ color: '#7a6230', roughness: 0.65, metalness: 0.35 })
      : null;

    for (const chest of chests) {
      const pos = this.gridToWorldInto(chest.x, chest.y, this.scratchVec3);
      const g = new THREE.Group();
      const bodyMat = chest.opened ? woodOpenMat! : woodMat!;
      const trimMat = chest.opened ? goldDimMat! : goldMat!;

      addMesh(g, bodyGeo, bodyMat, [0, 0.095, 0]);
      addMesh(g, bandGeo, trimMat, [0, 0.18, 0]);
      addMesh(g, claspGeo, trimMat, [0, 0.17, 0.135]);

      if (chest.opened) {
        const lid = addMesh(g, lidGeo, bodyMat, [0, 0.255, -0.155]);
        lid.rotation.x = -Math.PI * 0.58;
      } else {
        addMesh(g, lidGeo, bodyMat, [0, 0.24, 0]);
        addMesh(g, haloGeo!, haloMat!, [0, 0.025, 0]);
        closedPositions.push({ x: pos.x + 0.26, y: pos.y + 0.02, z: pos.z + 0.06 });
      }

      // Offset beside a standing unit's right boot and in front of buildings seated at z - 0.10
      g.position.set(pos.x + 0.26, pos.y + 0.02, pos.z + 0.06);
      this.chestGroup.add(g);
    }

    if (closedPositions.length > 0) {
      this.chestSparkleMat = buildChestSparkles(this.chestGroup, closedPositions);
    }
  }

  /** Updates only the hover path line without rebuilding all move/attack/beacon tile highlights. */
  private syncPreviewPath() {
    if (!this.state) return;
    const { previewPath } = this.state;
    const sig = previewPath.map((p) => `${p.x},${p.y}`).join(';');
    if (sig === this.lastPathSignature) return;
    this.lastPathSignature = sig;

    disposeTree(this.pathGroup);
    this.pathGroup.clear();

    if (previewPath.length > 1) {
      const pts = previewPath.map((pt) => {
        const w = this.gridToWorldInto(pt.x, pt.y, new THREE.Vector3());
        w.y += 0.12;
        return w;
      });
      this.pathGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: '#ffe566' }),
        ),
      );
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
      rec.body.position.y = getUnitPlaneSize(unit)[1] / 2 - 0.04 - (swimming && !inBoat ? 0.62 : 0);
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
      rec.baseEmissiveIntensity = spent ? 0.08 : 0.34;
      if (!rec.flashing) {
        rec.material.emissive.set('#ffffff');
        rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
      }
      rec.ringMaterial.color.set(
        unit.uid === this.state.selectedUnitUid ? '#ffe066' : RING_COLOR[unit.faction],
      );
    }

    for (const [uid, rec] of this.unitRecords) {
      if (!aliveIds.has(uid)) {
        this.unitMotions.delete(uid);
        this.unitRecords.delete(uid);
        rec.ringMaterial.visible = false;
        rec.shadowMesh.visible = false;
        const boat = rec.group.getObjectByName('boat');
        if (boat) boat.visible = false;
        rec.material.transparent = true;
        rec.material.alphaTest = 0.04;
        rec.material.depthWrite = false;
        rec.material.needsUpdate = true;
        this.dyingUnits.push({
          group: rec.group,
          body: rec.body,
          material: rec.material,
          baseY: rec.body.position.y,
          tiltDir: this.state.units.some((u) => u.uid === uid && u.hp <= 0) ? (rec.lastFlipX ? 1 : -1) : 0,
          bornAt: performance.now(),
          duration: 320,
        });
      }
    }
  }

  private createUnitRecord(unit: BattleUnit): UnitSpriteRecord {
    const group = new THREE.Group();
    const lastFlipX = unit.facing === 'left';
    const tex = getHD2DUnitTexture(unit, 0);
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
    const body = addMesh(group, new THREE.PlaneGeometry(planeW, planeH), material, [0, planeH / 2 - 0.04, 0], 'c');
    body.scale.x = lastFlipX ? -1 : 1;

    // Soft contact shadow under the boots
    const shadowMesh = addMesh(
      group,
      new THREE.CircleGeometry(0.34, 16),
      new THREE.MeshBasicMaterial({ color: '#0a0705', transparent: true, opacity: 0.42, depthWrite: false }),
      [0, 0.015, 0],
    );
    shadowMesh.rotation.x = -Math.PI / 2;

    const ringMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    addMesh(group, new THREE.RingGeometry(0.34, 0.42, 24), ringMaterial, [0, 0.028, 0]).rotation.x = -Math.PI / 2;

    this.unitGroup.add(group);
    return {
      group,
      body,
      material,
      ringMaterial,
      shadowMesh,
      lastFrame: 0,
      lastFlipX,
      baseEmissiveIntensity: 0.34,
      flashing: false,
    };
  }

  start() {
    if (this.rafId || this.disposed) return;
    this.lastFrameTime = 0;
    const loop = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (this.lastFrameTime > 0 && now - this.lastFrameTime < MIN_FRAME_INTERVAL_MS) return;
      this.renderFrame(now);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.inputAbort.abort();
    this.resizeObserver.disconnect();
    this.minimap?.dispose();
    this.minimap = null;

    if (this.movingAnim) {
      const pending = this.movingAnim;
      this.movingAnim = null;
      pending.resolve();
    }

    disposeTree(this.scene);
    this.scene.clear();
    this.unitRecords.clear();
    this.unitMotions.clear();
    this.dyingUnits.length = 0;
    this.effects.length = 0;
    this.fxLights.length = 0;
    this.floatingTexts.length = 0;
    this.escapeBeacons.length = 0;
    this.anchors.clear();
    this.fadedMats.clear();
    this.lastChestSignature = '';
    this.chestSparkleMat = null;
    this.diorama = null;
    this.state = null;

    releaseHD2DTextures();
    this.bloomPass.dispose();
    this.hd2dPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  spawnFloatingText(tx: number, ty: number, text: string, color = '#fff', scale = 1) {
    if (this.disposed) return;
    const now = performance.now();
    // Stack simultaneous texts on the same tile (e.g. "-74" + "擊破！" or "+HP" + "+MP") cleanly
    let recentSameTile = 0;
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (ft.x === tx && ft.y === ty && now - ft.bornAt < 380) recentSameTile++;
    }
    this.floatingTexts.push({
      x: tx,
      y: ty,
      text,
      color,
      bornAt: now,
      duration: 1100,
      scale,
      offsetY: recentSameTile * 24,
    });
  }

  spawnEffect(kind: EffectKind, fromTile: GridPoint, toTile: GridPoint, duration = 480, flip = false) {
    if (this.disposed) return;
    this.revealTile(toTile);
    const from = this.gridToWorldInto(fromTile.x, fromTile.y, new THREE.Vector3());
    const to = this.gridToWorldInto(toTile.x, toTile.y, new THREE.Vector3());
    const fx = createEffect(kind, from, to, performance.now(), duration, flip);
    this.fxGroup.add(fx.group);
    this.effects.push(fx);
  }

  /** Plays a non-blocking attack lunge / spear dart / bow draw recoil on `unitUid`. */
  animateLunge(unitUid: string, towardTile: GridPoint, duration = 300, style: LungeStyle = 'melee') {
    if (this.disposed || !this.state) return;
    const unit = this.state.units.find((u) => u.uid === unitUid);
    if (!unit) return;
    const dx = towardTile.x - unit.x;
    const dz = towardTile.y - unit.y;
    const len = Math.hypot(dx, dz);
    const dirX = len > 1e-3 ? dx / len : unit.facing === 'left' ? -1 : 1;
    const dirZ = len > 1e-3 ? dz / len : 0;
    this.unitMotions.set(unitUid, { kind: 'lunge', style, dirX, dirZ, bornAt: performance.now(), duration });
  }

  /** Plays a directional hit knockback and impact flash on `unitUid`. */
  animateHit(unitUid: string, fromTile: GridPoint, isCrit = false) {
    if (this.disposed || !this.state) return;
    const unit = this.state.units.find((u) => u.uid === unitUid);
    if (!unit) return;
    const dx = unit.x - fromTile.x;
    const dz = unit.y - fromTile.y;
    const len = Math.hypot(dx, dz);
    const dirX = len > 1e-3 ? dx / len : unit.facing === 'left' ? 1 : -1;
    const dirZ = len > 1e-3 ? dz / len : 0;
    this.unitMotions.set(unitUid, {
      kind: 'hit',
      dirX,
      dirZ,
      isCrit,
      bornAt: performance.now(),
      duration: isCrit ? 340 : 230,
    });
  }

  /** Plays a quick agile sidestep hop when `unitUid` evades an attack. */
  animateDodge(unitUid: string, fromTile: GridPoint) {
    if (this.disposed || !this.state) return;
    const unit = this.state.units.find((u) => u.uid === unitUid);
    if (!unit) return;
    const ax = unit.x - fromTile.x;
    const az = unit.y - fromTile.y;
    const len = Math.hypot(ax, az) || 1;
    const nx = ax / len;
    const nz = az / len;
    // Blend lateral sidestep with a slight retreat
    const sx = -nz * 0.72 + nx * 0.45;
    const sz = nx * 0.72 + nz * 0.45;
    const sLen = Math.hypot(sx, sz) || 1;
    this.unitMotions.set(unitUid, {
      kind: 'dodge',
      dirX: sx / sLen,
      dirZ: sz / sLen,
      bornAt: performance.now(),
      duration: 290,
    });
  }

  triggerShake(strength = 6, durationMs = 240) {
    if (this.disposed) return;
    this.shakeStrength = strength * 0.03;
    this.shakeUntil = performance.now() + durationMs;
  }

  animateMove(unitUid: string, path: GridPoint[], msPerTile = 85): Promise<void> {
    if (this.disposed || path.length <= 1) return Promise.resolve();
    if (this.movingAnim) {
      const prev = this.movingAnim;
      this.movingAnim = null;
      prev.resolve();
    }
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
    const half = this.viewHalfInto(this.targetZoom, this.scratchVec2);
    const maxX = Math.max(0, (this.mapW + 0.4) / 2 - half.x);
    const maxY = Math.max(0, (this.mapH + 2.2) / 2 - half.y);
    this.targetPan.x = THREE.MathUtils.clamp(this.targetPan.x, -maxX, maxX);
    this.targetPan.y = THREE.MathUtils.clamp(this.targetPan.y, -maxY, maxY);
  }

  private updateCamera(dt: number, now: number) {
    // Frame-rate-independent damping equivalent to 0.12 per 60fps frame
    const alpha = dt > 0 ? 1 - Math.exp(-7.67 * dt) : 1;
    const zoomDiff = this.targetZoom - this.camera.zoom;
    if (Math.abs(zoomDiff) > 1e-4) {
      this.camera.zoom += zoomDiff * alpha;
      this.camera.updateProjectionMatrix();
    } else if (zoomDiff !== 0) {
      this.camera.zoom = this.targetZoom;
      this.camera.updateProjectionMatrix();
    }

    this.clampPan();
    this.pan.lerp(this.targetPan, alpha);

    const shaking = now < this.shakeUntil;
    const shakeX = shaking ? (Math.random() - 0.5) * this.shakeStrength : 0;
    const shakeY = shaking ? (Math.random() - 0.5) * this.shakeStrength : 0;

    this.camera.position.set(this.pan.x + shakeX, CAM_OFFSET + shakeY, this.pan.y + CAM_OFFSET);
    this.camera.lookAt(this.pan.x, 0, this.pan.y);
  }

  private renderFrame(now: number) {
    if (this.disposed || !this.state || !this.diorama) return;
    const dt = this.lastFrameTime > 0 ? Math.min(0.067, Math.max(0, (now - this.lastFrameTime) / 1000)) : 1 / 30;
    this.lastFrameTime = now;

    if (this.minimap && this.minimapDirty && now >= this.nextMinimapPhotoAllowed) {
      this.minimapDirty = false;
      this.nextMinimapPhotoAllowed = now + 220;
      this.photographField();
    }

    this.updateCamera(dt, now);
    this.animateScenery(this.diorama, now);
    this.updateCursor(this.state.hoverTile, now);
    this.updateUnits(this.state.units, now);

    // Compact active effects in-place without allocating a new array every frame
    if (this.effects.length > 0) {
      let write = 0;
      for (let i = 0; i < this.effects.length; i++) {
        const fx = this.effects[i];
        if (updateEffect(fx, now)) {
          this.effects[write++] = fx;
        } else {
          disposeTree(fx.group);
          this.fxGroup.remove(fx.group);
        }
      }
      this.effects.length = write;
    }
    this.syncEffectLights();
    this.updateDyingUnits(now);

    this.composer.render();
    this.drawHud(this.state.units, now);

    if (this.minimap) {
      const half = this.viewHalfInto(this.camera.zoom, this.scratchVec2);
      this.minimap.draw({
        mapW: this.mapW,
        mapH: this.mapH,
        view: {
          x: this.mapW / 2 + this.pan.x - half.x,
          y: this.mapH / 2 + this.pan.y - half.y,
          w: half.x * 2,
          h: half.y * 2,
        },
        units: this.state.units,
        selectedUid: this.state.selectedUnitUid,
        chests: this.state.chests,
      });
    }
    this.onAfterRender?.();
  }

  private animateScenery(diorama: Diorama, now: number) {
    const tSec = now * 0.001;
    this.hd2dPass.uniforms.uTime.value = tSec;
    if (diorama.water) diorama.water.uniforms.uTime.value = tSec;
    for (let i = 0; i < this.escapeBeacons.length; i++) {
      this.escapeBeacons[i].rotation.y = tSec * 1.5;
    }
    updateParticles(diorama.particles, tSec);
    if (this.chestSparkleMat) this.chestSparkleMat.uniforms.uTime.value = tSec;
  }

  private updateCursor(tile: GridPoint | null, now: number) {
    this.cursorGroup.visible = tile !== null;
    if (!tile) return;
    const pos = this.gridToWorldInto(tile.x, tile.y, this.scratchVec3);
    this.cursorGroup.position.set(pos.x, pos.y + 0.03 + Math.sin(now * 0.008) * 0.025, pos.z);
  }

  /** Moves and animates unit sprites; populates `this.anchors` with screen positions for HUD bars. */
  private updateUnits(units: BattleUnit[], now: number) {
    this.anchors.clear();
    this.fadedMats.clear();
    const idleFrame: 0 | 1 = Math.floor(now / 360) % 2 === 0 ? 0 : 1;

    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      const rec = this.unitRecords.get(unit.uid);
      if (!unit.alive || !rec) continue;

      const pos = this.unitPositionInto(unit, now, this.scratchVec3);
      const motion = this.unitMotions.get(unit.uid);
      let tilt = 0;
      let flashing = false;

      if (motion) {
        const rawT = (now - motion.bornAt) / motion.duration;
        if (rawT >= 1) {
          this.unitMotions.delete(unit.uid);
        } else {
          const t = Math.max(0, rawT);
          const signX = Math.abs(motion.dirX) > 0.05 ? Math.sign(motion.dirX) : unit.facing === 'left' ? -1 : 1;
          if (motion.kind === 'lunge') {
            let fwd = 0;
            let hop = 0;
            let lean = 0;
            if (motion.style === 'bow') {
              const s = Math.sin(t * Math.PI);
              fwd = -0.16 * s * (1 - t * 0.35);
              lean = -0.1 * s;
            } else if (motion.style === 'spear') {
              if (t < 0.14) {
                const u = t / 0.14;
                fwd = -0.14 * u;
                lean = -0.1 * u;
              } else if (t < 0.38) {
                const u = (t - 0.14) / 0.24;
                const e = 1 - (1 - u) ** 3;
                fwd = -0.14 + 0.7 * e;
                hop = Math.sin(u * Math.PI) * 0.06;
                lean = -0.1 + 0.34 * e;
              } else {
                const u = (t - 0.38) / 0.62;
                const e = (1 - u) ** 2;
                fwd = 0.56 * e;
                lean = 0.24 * e;
              }
            } else {
              if (t < 0.18) {
                const u = t / 0.18;
                fwd = -0.1 * Math.sin(u * Math.PI * 0.5);
                lean = -0.08 * u;
              } else if (t < 0.44) {
                const u = (t - 0.18) / 0.26;
                const e = 1 - (1 - u) ** 3;
                fwd = -0.1 + 0.54 * e;
                hop = Math.sin(u * Math.PI) * 0.11;
                lean = -0.08 + 0.28 * e;
              } else {
                const u = (t - 0.44) / 0.56;
                const e = (1 - u) ** 2;
                fwd = 0.44 * e;
                lean = 0.2 * e;
              }
            }
            pos.x += motion.dirX * fwd;
            pos.z += motion.dirZ * fwd;
            pos.y += hop;
            tilt = -signX * lean;
          } else if (motion.kind === 'hit') {
            const amp = motion.isCrit ? 0.3 : 0.17;
            const knock = amp * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t) ** 1.4;
            const shudder = motion.isCrit ? Math.sin(t * Math.PI * 6) * 0.055 * (1 - t) : 0;
            pos.x += motion.dirX * knock + shudder;
            pos.z += motion.dirZ * knock;
            tilt = -signX * (motion.isCrit ? 0.22 : 0.13) * Math.sin(t * Math.PI);
            if (t < 0.65) {
              flashing = true;
              const f = 1 - t / 0.65;
              rec.material.emissive.set(motion.isCrit ? '#ff8a66' : '#ffd2c2');
              rec.material.emissiveIntensity = rec.baseEmissiveIntensity + f * (motion.isCrit ? 0.8 : 0.6);
            }
          } else {
            const s = Math.sin(t * Math.PI);
            pos.x += motion.dirX * 0.3 * s;
            pos.z += motion.dirZ * 0.3 * s;
            pos.y += 0.14 * s;
            tilt = -signX * 0.14 * s;
          }
        }
      }

      if (rec.flashing && !flashing) {
        rec.material.emissive.set('#ffffff');
        rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
      }
      rec.flashing = flashing;
      rec.body.rotation.z = tilt;
      rec.group.position.copy(pos);

      // Look up standing props that geometrically occlude a unit at this tile (and adjacent tiles mid-step)
      const treeMats = this.diorama?.treeMats;
      if (treeMats) {
        const gx = pos.x + (this.mapW - 1) / 2;
        const gz = pos.z + (this.mapH - 1) / 2;
        const tx = Math.round(gx);
        const ty = Math.round(gz);
        const primary = treeMats.get(`${tx},${ty}`);
        if (primary) {
          for (let m = 0; m < primary.length; m++) this.fadedMats.add(primary[m]);
        }
        if (this.movingAnim?.unitUid === unit.uid) {
          const fx = Math.floor(gx);
          const fz = Math.floor(gz);
          if (fx !== tx || fz !== ty) {
            const lo = treeMats.get(`${fx},${fz}`);
            if (lo) {
              for (let m = 0; m < lo.length; m++) this.fadedMats.add(lo[m]);
            }
          }
          const cx = Math.ceil(gx);
          const cz = Math.ceil(gz);
          if (cx !== tx || cz !== ty) {
            const hi = treeMats.get(`${cx},${cz}`);
            if (hi) {
              for (let m = 0; m < hi.length; m++) this.fadedMats.add(hi[m]);
            }
          }
        }
      }

      const frame = unit.acted && unit.faction === 'player' ? 0 : idleFrame;
      if (rec.lastFrame !== frame) {
        rec.lastFrame = frame;
        rec.material.map = rec.material.emissiveMap = getHD2DUnitTexture(unit, frame);
      }
      const flipX = unit.facing === 'left';
      if (rec.lastFlipX !== flipX) {
        rec.lastFlipX = flipX;
        rec.body.scale.x = flipX ? -1 : 1;
      }

      pos.y += 0.04;
      this.anchors.set(unit.uid, this.toOverlay(pos));
    }
    const fadeable = this.diorama?.fadeableMats;
    if (fadeable) {
      for (let i = 0; i < fadeable.length; i++) {
        fadeTree(fadeable[i], this.fadedMats.has(fadeable[i]));
      }
    }
  }

  /** Drives the pre-allocated PointLight pool from the brightest active VFX without reallocating lights. */
  private syncEffectLights() {
    let used = 0;
    for (let i = this.effects.length - 1; i >= 0 && used < this.fxLights.length; i--) {
      const fx = this.effects[i];
      if (!fx.light) continue;
      const mult = fx.light.curve ? fx.light.curve(fx.progress) : 1 - fx.progress;
      const intensity = fx.light.intensity * Math.max(0, mult);
      if (intensity <= 0.01) continue;
      const pl = this.fxLights[used++];
      pl.color.set(fx.light.color);
      pl.position.copy(fx.light.pos);
      pl.distance = fx.light.distance;
      pl.intensity = intensity;
    }
    for (let i = used; i < this.fxLights.length; i++) {
      this.fxLights[i].intensity = 0;
    }
  }

  /** Smoothly dissolves departing unit sprites over 320ms before freeing their GPU resources. */
  private updateDyingUnits(now: number) {
    if (this.dyingUnits.length === 0) return;
    let write = 0;
    for (let i = 0; i < this.dyingUnits.length; i++) {
      const d = this.dyingUnits[i];
      const rawT = (now - d.bornAt) / d.duration;
      if (rawT >= 1) {
        disposeTree(d.group);
        this.unitGroup.remove(d.group);
      } else {
        const t = Math.max(0, rawT);
        d.material.opacity = (1 - t) * (1 - t);
        if (d.tiltDir) {
          d.material.emissive.set('#ff6b57');
          d.material.emissiveIntensity = 0.55 * (1 - t);
          d.body.position.y = d.baseY - t * 0.24;
          d.body.rotation.z = d.tiltDir * t * 0.28;
        }
        this.dyingUnits[write++] = d;
      }
    }
    this.dyingUnits.length = write;
  }

  /** World position of a unit, following its hop animation while it moves. */
  private unitPositionInto(unit: BattleUnit, now: number, out: THREE.Vector3): THREE.Vector3 {
    const anim = this.movingAnim;
    if (anim?.unitUid !== unit.uid) return this.gridToWorldInto(unit.x, unit.y, out);

    const progress = Math.max(0, now - anim.startedAt) / anim.msPerTile;
    const lastSeg = anim.path.length - 1;
    if (progress >= lastSeg) {
      this.movingAnim = null;
      anim.resolve();
      // unit.x/y are only updated after resolve(), so hold the destination for this frame.
      const end = anim.path[lastSeg];
      return this.gridToWorldInto(end.x, end.y, out);
    }
    const seg = Math.floor(progress);
    const t = progress - seg;
    const a = anim.path[seg];
    const b = anim.path[seg + 1];
    this.gridToWorldInto(a.x, a.y, out);
    this.gridToWorldInto(b.x, b.y, this.scratchVec3B);
    out.lerp(this.scratchVec3B, t);
    out.y += Math.sin(t * Math.PI) * 0.25;
    return out;
  }

  /** Projects a world position (mutating it) to logical CSS pixels on the overlay canvas. */
  private toOverlay(world: THREE.Vector3): ScreenPoint {
    world.project(this.camera);
    return {
      sx: (world.x * 0.5 + 0.5) * this.viewW,
      sy: (-world.y * 0.5 + 0.5) * this.viewH,
    };
  }

  private drawHud(units: BattleUnit[], now: number) {
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      const anchor = this.anchors.get(unit.uid);
      if (anchor) drawUnitHud(ctx, unit, anchor);
    }

    if (this.floatingTexts.length > 0) {
      let write = 0;
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        if (now - ft.bornAt < ft.duration) {
          this.floatingTexts[write++] = ft;
          const world = this.gridToWorldInto(ft.x, ft.y, this.scratchVec3);
          world.y += 1.25;
          const t = Math.max(0, (now - ft.bornAt) / ft.duration);
          drawFloatingText(ctx, ft, t, this.toOverlay(world));
        }
      }
      this.floatingTexts.length = write;
    }
  }
}
