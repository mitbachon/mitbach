import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { select, selectIsland, selectOpening, useApp, WALL_MAX, type CamView } from '../store';
import { framePoint, wallDims } from '../model/layout';
import { freeSlots, type Slot } from '../model/placement';
import type { Row, WallId } from '../model/types';
import { Icon } from '../ui/icons';
import type { Selection } from '../model/types';
import { buildKitchen, LED_POOL, PENDANT_POOL, SHADOW_CASTERS, SPOT_POOL, type BuildResult } from './builder';
import { LIGHT_COLOR, Materials, type MatKey } from './materials';
import { PathTraceDriver } from './pathtrace';
import { viewer } from './viewerApi';

const isMobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAY_BG = new THREE.Color('#e3e7ea');
const NIGHT_BG = new THREE.Color('#1b1f24');

let rectInit = false;

function geometryKey(p: ReturnType<typeof useApp.getState>['project']) {
  return JSON.stringify([p.room, p.walls, p.dims, p.finish.handle, p.finish.upperFront, p.finish.islandFront, p.finish.props, p.finish.light.pendants]);
}

function Meshes({ res, mats }: { res: BuildResult; mats: Materials }) {
  const wallRefs = useRef<(THREE.Group | null)[]>([]);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    // hide walls the camera is behind (dollhouse view)
    res.wallGeos.forEach((w, i) => {
      const g = wallRefs.current[i];
      if (!g) return;
      tmp.copy(camera.position).sub(w.point);
      const vis = tmp.dot(w.normal) > -0.05;
      // a wall appearing or disappearing changes the shadows: draw them again once
      if (g.visible !== vis) { g.visible = vis; gl.shadowMap.needsUpdate = true; }
    });
  });
  const mesh = (k: MatKey, g: THREE.BufferGeometry, key: string) => (
    <mesh key={key} geometry={g} material={mats.get(k)}
      castShadow={SHADOW_CASTERS.includes(k.split('#')[0] as MatKey)}
      receiveShadow={k !== 'led' && k !== 'downlight' && k !== 'ceiling' && k !== 'glass' && k !== 'windowGlass'}
      renderOrder={k === 'glass' || k === 'windowGlass' ? 2 : 0} />
  );
  return (
    <group>
      {[...res.geos].map(([k, g]) => mesh(k, g, k))}
      {res.wallGeos.map((w, i) => (
        <group key={w.id} ref={(el) => { wallRefs.current[i] = el; }} userData={{ wall: w.id }}>
          {[...w.geos].map(([k, g]) => mesh(k, g, w.id + k))}
        </group>
      ))}
    </group>
  );
}

function Lights({ res, night }: { res: BuildResult; night: boolean }) {
  const light = useApp((s) => s.project.finish.light);
  const tint = LIGHT_COLOR[light.temp];
  const sun = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  const c = useMemo(() => res.bounds.getCenter(new THREE.Vector3()), [res]);
  const size = useMemo(() => res.bounds.getSize(new THREE.Vector3()), [res]);
  useEffect(() => {
    const s = sun.current;
    if (!s) return;
    s.target.position.set(c.x, 0, c.z);
    s.position.set(c.x - 4, 6.5, c.z + 5);
    scene.add(s.target);
    const r = Math.max(size.x, size.z) * 0.75 + 1;
    Object.assign(s.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 20 });
    s.shadow.camera.updateProjectionMatrix();
    return () => { scene.remove(s.target); };
  }, [c, size, scene]);
  return (
    <>
      <hemisphereLight args={[0xf2f5ff, 0xd9d3c9, night ? 0.1 : 0.9]} />
      <directionalLight ref={sun} intensity={night ? 0 : 3.0} color={0xffeedb} castShadow
        shadow-mapSize={isMobile ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight intensity={night ? 0.04 : 0.7} position={[c.x + 2, 3, c.z + 6]} />
      {/* fixed number of lights: unused ones are switched off, never removed (no shader recompiles) */}
      {Array.from({ length: LED_POOL }, (_, i) => {
        const l = res.leds[i];
        return <rectAreaLight key={i} args={[0xffc98f, 1, 0.1, 0.03]} color={tint} intensity={l && light.led ? (night ? 14 : 5) * Math.max(1, l.length / 1.2) : 0}
          width={l ? l.length : 0.01} height={0.03} position={l ? l.center : [0, -5, 0]} rotation={[-Math.PI / 2, l ? l.rotY : 0, 0, 'YXZ']} />;
      })}
      {/* always mounted (off by day): switching them on never rebuilds the materials, so evening view never freezes */}
      {Array.from({ length: SPOT_POOL }, (_, i) => {
        const p = res.downlights[i];
        return <spotLight key={i} position={p ?? [0, -5, 0]} intensity={p && night ? 7 : 0} angle={Math.PI / 3.2} penumbra={0.75} decay={2} distance={0} color={tint}
          target-position={p ? [p.x, 0, p.z] : [0, -6, 0]} />;
      })}
      {/* lamps over the island: a fixed number of point lights, off when unused */}
      {Array.from({ length: PENDANT_POOL }, (_, i) => {
        const p = res.pendants[i];
        return <pointLight key={'pd' + i} position={p ?? [0, -5, 0]} color={tint} intensity={p ? (night ? 3.2 : 0.5) : 0} distance={4} decay={2} />;
      })}
    </>
  );
}

function SpotTargets({ res }: { res: BuildResult }) {
  // spotLight targets are not in the scene graph: update their matrices once after each rebuild
  const { scene } = useThree();
  const dirty = useRef(true);
  useEffect(() => { dirty.current = true; }, [res]);
  useFrame(() => {
    if (!dirty.current) return;
    dirty.current = false;
    scene.traverse((o) => { if ((o as THREE.SpotLight).isSpotLight) (o as THREE.SpotLight).target.updateMatrixWorld(); });
  });
  return null;
}

/** Shadows only depend on the kitchen, not on the camera: draw them again only when something changed. */
function StaticShadows({ res }: { res: BuildResult }) {
  const { gl, invalidate } = useThree();
  const finish = useApp((s) => s.project.finish);
  const night = useApp((s) => s.night);
  useEffect(() => { gl.shadowMap.autoUpdate = false; return () => { gl.shadowMap.autoUpdate = true; }; }, [gl]);
  useEffect(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, res, finish, night, invalidate]);
  return null;
}

function Highlight({ res }: { res: BuildResult }) {
  const sel = useApp((s) => s.sel);
  const selOp = useApp((s) => s.selOp);
  const selIsland = useApp((s) => s.selIsland);
  const pt = useApp((s) => s.pathTrace);
  const id = sel?.id ?? selOp?.id ?? (selIsland ? 'island:' + selIsland : undefined);
  const info = id && res.picks.find((p) => p.id === id);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const edges = useMemo(() => new THREE.EdgesGeometry(geo), [geo]);
  if (!info || pt) return null;
  const s = info.size.clone().addScalar(0.012);
  return (
    <group position={info.center} rotation={[0, info.rotY, 0]} scale={s}>
      <mesh geometry={geo} renderOrder={5}>
        <meshBasicMaterial color="#d9a45b" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges} renderOrder={6}>
        <lineBasicMaterial color="#d9a45b" depthTest={false} transparent opacity={0.95} />
      </lineSegments>
    </group>
  );
}

/** Dimension labels as plain DOM chips, positioned every frame (lighter than <Html>). */
function Labels({ res }: { res: BuildResult }) {
  const show = useApp((s) => s.showDims && !s.present);
  const pt = useApp((s) => s.pathTrace);
  const { gl, camera, size } = useThree();
  const els = useRef<HTMLDivElement[]>([]);
  const on = show && !pt;
  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host || !on) return;
    const layer = document.createElement('div');
    layer.className = 'lbl-layer';
    els.current = res.labels.map((l) => {
      const d = document.createElement('div');
      d.className = 'lbl';
      d.textContent = l.text;
      layer.appendChild(d);
      return d;
    });
    host.appendChild(layer);
    return () => { layer.remove(); els.current = []; };
  }, [gl, res, on]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    res.labels.forEach((l, i) => {
      const el = els.current[i];
      if (!el) return;
      v.copy(l.pos).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.style.display = visible ? '' : 'none';
      el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2) * size.width}px,${((1 - v.y) / 2) * size.height}px)`;
    });
  });
  if (!on) return null;
  return (
    <lineSegments geometry={res.dimLines}>
      <lineBasicMaterial color="#3f474e" />
    </lineSegments>
  );
}

/** "+" on every free space of the walls facing the camera, drawn as a dashed frame around that space on the 3D picture. */
export interface Slot3D {
  key: string; wall: WallId; row: Row; slot: Slot; grow?: 'start' | 'end';
  /** corners of the free space (or one point for "make the wall longer"), metres */
  pts: THREE.Vector3[]; n: THREE.Vector3;
}
interface SlotLink { els: Map<string, HTMLButtonElement>; set: (s: Slot3D[]) => void; kick: () => void }

/** inside the canvas: works out the free spaces and moves the frames to follow the camera */
function SlotTracker({ res, link }: { res: BuildResult; link: SlotLink }) {
  const { camera, size, invalidate } = useThree();
  const project = useApp((s) => s.project);
  useEffect(() => { link.kick = invalidate; }, [link, invalidate]);
  const slots = useMemo(() => {
    const out: Slot3D[] = [];
    for (const wl of res.layout.walls) {
      const rows: Row[] = wl.island ? ['base'] : ['base', 'upper'];
      const n = new THREE.Vector3(wl.frame.nx, 0, wl.frame.ny);
      const dims = wallDims(project, wl.id);
      for (const row of rows) {
        const r = row === 'base' ? wl.base : wl.upper;
        const depth = row === 'base' ? dims.baseDepth : dims.upperDepth;
        const [h0, h1] = row === 'base' ? [dims.plinth, dims.counterTop - dims.counterThick] : [dims.upperBottom, dims.upperTop];
        const pt = (u: number, h: number) => { const [x, y] = framePoint(wl.frame, u, depth); return new THREE.Vector3(x / 100, h / 100, y / 100); };
        const free = freeSlots(r, 10);
        for (const sl of free) {
          out.push({ key: `${wl.id}-${row}-${Math.round(sl.u0)}`, wall: wl.id, row, slot: sl, n, pts: [pt(sl.u0, h0), pt(sl.u1, h0), pt(sl.u0, h1), pt(sl.u1, h1)] });
        }
        // a full row: offer to make the wall longer at its open end
        if (!free.length && wl.wall.length < WALL_MAX) {
          const grow: 'start' | 'end' | null = wl.island || !wl.endCorner ? 'end' : !wl.startCorner ? 'start' : null;
          if (grow) {
            const u = grow === 'end' ? r.end + 12 : r.start - 12;
            out.push({ key: `${wl.id}-${row}-grow`, wall: wl.id, row, grow, slot: { u0: grow === 'end' ? r.end : r.start, u1: grow === 'end' ? r.end : r.start }, n, pts: [pt(u, (h0 + h1) / 2)] });
          }
        }
      }
    }
    return out;
  }, [res, project]);
  const { set } = link;
  useEffect(() => { set(slots); }, [slots, set]);
  useEffect(() => () => set([]), [set]);
  const v = useMemo(() => new THREE.Vector3(), []);
  const to = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (const s of slots) {
      const el = link.els.get(s.key);
      if (!el) continue;
      to.copy(camera.position).sub(s.pts[0]);
      let on = to.dot(s.n) > 0.25 * to.length();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of s.pts) {
        v.copy(p).project(camera);
        if (v.z >= 1) on = false;
        const x = ((v.x + 1) / 2) * size.width, y = ((1 - v.y) / 2) * size.height;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      on = on && cx > 0 && cx < size.width && cy > 0 && cy < size.height;
      el.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      // "make longer" sits just past the wall's end; keep it on screen
      if (s.grow) { el.style.transform = `translate(${Math.min(Math.max(cx, 44), size.width - 44)}px,${cy}px) translate(-50%,-50%)`; continue; }
      // the frame keeps a minimum size so a narrow space is still easy to tap
      const w = Math.max(x1 - x0, 52), h = Math.max(y1 - y0, 52);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.transform = `translate(${cx - w / 2}px,${cy - h / 2}px)`;
      el.classList.toggle('small', h < 76 || w < 84);
    }
  });
  return null;
}

/** outside the canvas: the frames and buttons themselves */
function SlotButtons({ slots, link }: { slots: Slot3D[]; link: SlotLink }) {
  const hidden = useApp((s) => !!(s.sel || s.selOp || s.selIsland || s.addTarget || s.pathTrace || s.present));
  useEffect(() => { if (!hidden) link.kick(); }, [hidden, slots, link]);
  if (hidden || !slots.length) return null;
  return (
    <div className="slots3d">
      {slots.map((s) => (
        <button key={s.key} ref={(el) => { if (el) link.els.set(s.key, el); else link.els.delete(s.key); }} type="button"
          className={'s3d' + (s.grow ? ' grow' : '')} style={{ visibility: 'hidden' }}
          aria-label={s.grow
            ? `להאריך את הקיר ולהוסיף ${s.row === 'base' ? 'למטה' : 'למעלה'}`
            : `להוסיף ${s.row === 'base' ? 'למטה' : 'למעלה'}: ${Math.round(s.slot.u1 - s.slot.u0)} ס״מ פנויים`}
          onClick={() => useApp.setState({ addTarget: { wall: s.wall, row: s.row, slot: s.slot, grow: s.grow } })}>
          <span className="s3d-dot"><Icon name="plus" size={24} /></span>
          <span className="s3d-t">{s.grow ? 'להאריך' : `${Math.round(s.slot.u1 - s.slot.u0)} ס״מ`}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Tap a cabinet to select it. The 3D view is for looking: moving cabinets happens on the wall
 * screen, so one finger here always rotates and two fingers always zoom.
 */
function Picker({ res }: { res: BuildResult }) {
  const { gl, camera } = useThree();
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const group = useMemo(() => {
    const g = new THREE.Group();
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial();
    for (const p of res.picks) {
      const m = new THREE.Mesh(box, mat);
      m.position.copy(p.center);
      m.rotation.y = p.rotY;
      m.scale.copy(p.size);
      m.userData = { wall: p.wall, row: p.row, id: p.id, opening: !!p.opening, island: !!p.island };
      g.add(m);
    }
    g.updateMatrixWorld(true);
    g.userData.dispose = () => { box.dispose(); mat.dispose(); };
    return g;
  }, [res]);
  useEffect(() => () => (group.userData.dispose as () => void)(), [group]);
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    let down: { x: number; y: number; t: number; id: number } | null = null;
    let fingers = 0;
    const pd = (e: PointerEvent) => {
      fingers++;
      down = fingers === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null;
    };
    const pu = (e: PointerEvent) => {
      fingers = Math.max(0, fingers - 1);
      if (!down || down.id !== e.pointerId || useApp.getState().pathTrace) { down = null; return; }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved > 8 || dt > 500) return;
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      if (useApp.getState().present) return; // the full-screen view is for looking only
      const hits = ray.intersectObjects(group.children, false);
      // the island top when it is the nearest thing; cabinets win over the window behind them
      if (hits[0]?.object.userData.island) { selectIsland(hits[0].object.userData.wall); return; }
      const hit = hits.find((h) => !h.object.userData.opening && !h.object.userData.island) ?? hits.find((h) => !h.object.userData.island);
      if (hit?.object.userData.opening) selectOpening({ wall: hit.object.userData.wall, id: hit.object.userData.id });
      else { select(hit ? { wall: hit.object.userData.wall, row: hit.object.userData.row, id: hit.object.userData.id } as Selection : null); if (!hit) { selectOpening(null); selectIsland(null); } }
    };
    // A cancelled touch (iOS gestures, notifications) must not leave a "finger" behind:
    // OrbitControls would then read the next single finger as a pinch (zoom instead of rotate).
    type OC = { _pointers?: number[]; _onPointerUp?: (e: PointerEvent) => void; state?: number; enabled: boolean };
    const oc = controls as unknown as OC | null;
    const cancel = (e: PointerEvent) => {
      fingers = Math.max(0, fingers - 1);
      down = null;
      if (oc?._pointers?.includes(e.pointerId)) oc._onPointerUp?.(e);
    };
    const freshStart = (e: PointerEvent) => {
      if (e.isPrimary && oc?._pointers && oc._pointers.length > 0) { oc._pointers.length = 0; oc.state = -1; }
      if (e.isPrimary) fingers = 0;
    };
    const noMenu = (e: Event) => e.preventDefault();
    el.addEventListener('pointerdown', freshStart, { capture: true });
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('lostpointercapture', cancel);
    el.addEventListener('contextmenu', noMenu);
    return () => {
      el.removeEventListener('pointerdown', freshStart, { capture: true });
      el.removeEventListener('pointerdown', pd);
      el.removeEventListener('pointerup', pu);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('lostpointercapture', cancel);
      el.removeEventListener('contextmenu', noMenu);
    };
  }, [gl, camera, controls, group]);
  return null;
}

// ------------------------------------------------------------------ cameras

export function cameraPose(name: CamView, res: BuildResult, aspect: number, fov: number) {
  const c = res.focus.getCenter(new THREE.Vector3());
  const size = res.focus.getSize(new THREE.Vector3());
  const vf = THREE.MathUtils.degToRad(fov) / 2;
  const hf = Math.atan(Math.tan(vf) * aspect);
  const walls = res.wallViews.filter((w) => !w.island);
  const sum = walls.reduce((s, w) => s.add(w.normal), new THREE.Vector3());
  let hero: THREE.Vector3;
  if (sum.length() < 0.3) hero = new THREE.Vector3(-1, 0, 0.04).normalize();
  else {
    hero = sum.normalize();
    if (walls.length === 1) hero.add(new THREE.Vector3(-hero.z, 0, hero.x).multiplyScalar(-0.35)).normalize();
  }
  if (name === 'hero') {
    const r = Math.hypot(size.x, size.z) / 2;
    const dist = Math.max(r / Math.tan(vf), r / Math.tan(hf)) * (aspect < 1 ? 0.9 : 0.78) + (sum.length() < 0.3 ? 1.4 : 0.5);
    const target = new THREE.Vector3(c.x, 1.05, c.z);
    const hasIsland = res.wallViews.some((w) => w.island);
    return { pos: target.clone().addScaledVector(hero, dist).setY(hasIsland ? 2.15 : 1.7), target };
  }
  if (name === 'top') {
    const r = Math.max(size.x, size.z) / 2 + 0.5;
    const h = Math.max(r / Math.tan(vf), r / Math.tan(hf)) + 1.5;
    const target = new THREE.Vector3(c.x, 0.4, c.z);
    return { pos: target.clone().addScaledVector(hero, h * 0.28).setY(h), target };
  }
  if (name === 'walk') {
    // standing in the room, about 2 m in front of wall A, eyes at 160 cm
    const a = res.wallViews.find((x) => x.id === 'A') ?? res.wallViews[0];
    const back = Math.min(3.4, Math.max(2.4, Math.max(size.x, size.z) * 0.85));
    const pos = a.center.clone().addScaledVector(a.normal, back).setY(1.6);
    return { pos, target: pos.clone().addScaledVector(a.normal, -0.05).setY(1.592) };
  }
  const id = name.slice(5);
  const w = res.wallViews.find((x) => x.id === id) ?? res.wallViews[0];
  const half = w.length / 2 + 0.35;
  const dist = Math.max(2.2, half / Math.tan(hf), 1.45 / Math.tan(vf)) + 0.35;
  if (w.island) {
    const target = w.center.clone().setY(0.8);
    return { pos: target.clone().addScaledVector(w.normal, -dist).setY(2.1), target };
  }
  const target = w.center.clone().addScaledVector(w.normal, 0.3).setY(1.25);
  return { pos: target.clone().addScaledVector(w.normal, dist).setY(1.45), target };
}

function CameraRig({ res }: { res: BuildResult }) {
  const cam = useApp((s) => s.cam);
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const { camera, size, invalidate } = useThree();
  const glide = useRef<{ fp: THREE.Vector3; ft: THREE.Vector3; tp: THREE.Vector3; tt: THREE.Vector3; t0: number } | null>(null);
  const applied = useRef(-1);

  useEffect(() => {
    const pc = camera as THREE.PerspectiveCamera;
    pc.fov = size.width / size.height < 1 ? 62 : 50;
    pc.updateProjectionMatrix();
  }, [size, camera]);

  // move only on an explicit request (or the first build), not on every edit
  useEffect(() => {
    if (!controls || applied.current === cam.n) return;
    const instant = applied.current === -1 || reduceMotion;
    applied.current = cam.n;
    const pc = camera as THREE.PerspectiveCamera;
    const { pos, target } = cameraPose(cam.name, res, size.width / size.height, pc.fov);
    if (instant) {
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
    } else glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: pos, tt: target, t0: performance.now() };
    invalidate();
  }, [cam.n, cam.name, controls, res, camera, size, invalidate]);

  // on-screen buttons: turn around the kitchen and zoom (for when gestures are hard)
  useEffect(() => {
    if (!controls) return;
    viewer.orbit = (dir: number) => {
      const off = camera.position.clone().sub(controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), (dir * Math.PI) / 8);
      glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: controls.target.clone().add(off), tt: controls.target.clone(), t0: performance.now() - (reduceMotion ? 900 : 450) };
      invalidate();
    };
    viewer.zoom = (f: number) => {
      const off = camera.position.clone().sub(controls.target).multiplyScalar(f);
      const len = Math.min(14, Math.max(0.8, off.length()));
      off.setLength(len);
      glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: controls.target.clone().add(off), tt: controls.target.clone(), t0: performance.now() - (reduceMotion ? 900 : 450) };
      invalidate();
    };
    // walking inside: step forward / back, turn on the spot
    viewer.walk = (m: number) => {
      const dir = controls.target.clone().sub(camera.position).setY(0).normalize().multiplyScalar(m);
      const lo = res.bounds.min, hi = res.bounds.max;
      const to = camera.position.clone().add(dir);
      to.x = Math.min(Math.max(to.x, lo.x - 1.5), hi.x + 1.5);
      to.z = Math.min(Math.max(to.z, lo.z - 1.5), hi.z + 1.5);
      const d = to.clone().sub(camera.position);
      glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: to, tt: controls.target.clone().add(d), t0: performance.now() - (reduceMotion ? 900 : 500) };
      invalidate();
    };
    viewer.turn = (dir: number) => {
      const off = controls.target.clone().sub(camera.position);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), (dir * Math.PI) / 8);
      glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: camera.position.clone(), tt: camera.position.clone().add(off), t0: performance.now() - (reduceMotion ? 900 : 500) };
      invalidate();
    };
    return () => { viewer.orbit = null; viewer.zoom = null; viewer.walk = null; viewer.turn = null; };
  }, [controls, camera, invalidate, res]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => { glide.current = null; };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  // focus the selected cabinet, in the part of the view the editor does not cover
  const selId = useApp((s) => s.sel?.id);
  useEffect(() => {
    // with the view locked on a wall, the camera stays where it is
    if (!selId || !controls || viewer.dragging || useApp.getState().pathTrace || !useApp.getState().freeCam || useApp.getState().cam.name === 'walk') return;
    const info = res.picks.find((p) => p.id === selId);
    const wv = info && res.wallViews.find((w) => w.id === info.wall);
    if (!info || !wv) return;
    const target = info.center.clone();
    const cur = camera.position.clone().sub(controls.target).setY(0).normalize();
    const dir = cur.lerp(wv.normal, 0.6).normalize();
    const aspect = size.width / size.height;
    const dist = Math.min(4.2, Math.max(2.4, info.size.x * 2.2 + 1.6)) / Math.min(1, Math.pow(aspect, 0.55));
    const pos = target.clone().addScaledVector(dir, dist).setY(target.y + 0.5);
    if (reduceMotion) { camera.position.copy(pos); controls.target.copy(target); controls.update(); }
    else glide.current = { fp: camera.position.clone(), ft: controls.target.clone(), tp: pos, tt: target, t0: performance.now() };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId]);

  // the editor covers the bottom of the view: shift the picture up just enough that the selected
  // cabinet or window sits in the middle of the part that is still visible (also while it moves)
  const offset = useRef(0);
  const pv = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const pc = camera as THREE.PerspectiveCamera;
    const st = useApp.getState();
    const id = st.sel?.id ?? st.selOp?.id ?? (st.selIsland ? 'island:' + st.selIsland : undefined);
    let want = 0;
    if (id && !st.pathTrace && !st.dragging && viewer.bottomInset > 0) {
      const info = res.picks.find((x) => x.id === id);
      if (info) {
        pv.copy(info.center).project(pc);
        // screen y without our shift (the shift moves the picture up by `offset`)
        const y0 = ((1 - pv.y) / 2) * size.height + offset.current;
        const visible = size.height - viewer.bottomInset;
        want = Math.min(Math.max(y0 - visible / 2, 0), viewer.bottomInset);
      } else want = viewer.bottomInset / 2;
    }
    if (Math.abs(want - offset.current) > 0.5) {
      offset.current = reduceMotion ? want : offset.current + (want - offset.current) * 0.45;
      if (Math.abs(want - offset.current) < 3) offset.current = want;
      if (offset.current > 0.5) pc.setViewOffset(size.width, size.height, 0, offset.current, size.width, size.height);
      else { offset.current = 0; pc.clearViewOffset(); }
      invalidate();
    }
  });

  useFrame(() => {
    const g = glide.current;
    if (!g || !controls) return;
    let k = Math.min((performance.now() - g.t0) / 900, 1);
    k = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    camera.position.lerpVectors(g.fp, g.tp, k);
    controls.target.lerpVectors(g.ft, g.tt, k);
    controls.update();
    if (k >= 1) glide.current = null;
    invalidate();
  });
  return null;
}

function Environment({ night }: { night: boolean }) {
  const { gl, scene, invalidate } = useThree();
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  }, [gl]);
  useEffect(() => {
    scene.environment = env;
    return () => { scene.environment = null; };
  }, [env, scene]);
  useEffect(() => {
    scene.environmentIntensity = night ? 0.12 : 0.55;
    scene.background = (night ? NIGHT_BG : DAY_BG).clone();
    invalidate();
  }, [night, scene, invalidate]);
  return null;
}

function Kitchen({ link }: { link: SlotLink }) {
  const project = useApp((s) => s.project);
  const night = useApp((s) => s.night);
  const { invalidate } = useThree();
  const key = geometryKey(project);
  const res = useMemo(() => buildKitchen(useApp.getState().project), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(() => new Materials(() => invalidate()), [invalidate]);
  useEffect(() => () => mats.dispose(), [mats]);
  useEffect(() => { mats.apply(project.finish); invalidate(); }, [project.finish, mats, invalidate]);
  const photos = useApp((s) => s.photos);
  useEffect(() => { mats.setPhotos(photos); invalidate(); }, [photos, mats, invalidate]);
  useEffect(() => { mats.setNight(night); invalidate(); }, [night, mats, invalidate]);
  useEffect(() => () => {
    res.geos.forEach((g) => g.dispose());
    res.wallGeos.forEach((w) => w.geos.forEach((g) => g.dispose()));
    res.dimLines.dispose();
  }, [res]);
  useEffect(() => { viewer.result = res; invalidate(); }, [res, invalidate]);
  useEffect(() => () => { viewer.result = null; }, []);
  const lo = useMemo(() => res.bounds.min.clone().addScalar(-1.5).setY(0.05), [res]);
  const hi = useMemo(() => res.bounds.max.clone().addScalar(1.5).setY(2.5), [res]);
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  useEffect(() => {
    if (!controls) return;
    const end = () => { controls.target.clamp(lo, hi); controls.update(); };
    controls.addEventListener('end', end);
    return () => controls.removeEventListener('end', end);
  }, [controls, lo, hi]);
  return (
    <>
      <Environment night={night} />
      <Meshes res={res} mats={mats} />
      <Lights res={res} night={night} />
      <SpotTargets res={res} />
      <StaticShadows res={res} />
      <Highlight res={res} />
      <Labels res={res} />
      <Picker res={res} />
      <SlotTracker res={res} link={link} />
      <CameraRig res={res} />
      <PathTraceDriver res={res} />
    </>
  );
}

export default function Viewer3D() {
  // the camera faces a wall and stays put, unless free rotation is switched on
  const freeCam = useApp((s) => s.freeCam);
  const walk = useApp((s) => s.cam.name === 'walk');
  const [slots, setSlots] = useState<Slot3D[]>([]);
  const link = useMemo<SlotLink>(() => ({ els: new Map(), set: setSlots, kick: () => {} }), []);
  // a new key remounts the whole 3D view (fresh WebGL context) after a crash
  const [gen, setGen] = useState(0);
  const [lost, setLost] = useState(false);
  if (!rectInit) { RectAreaLightUniformsLib.init(); rectInit = true; }
  useEffect(() => {
    if (!lost) return;
    // iPhones drop the 3D context when memory runs low; if it does not come back, start a new one
    const t = setTimeout(() => { setLost(false); setGen((g) => g + 1); }, 1500);
    return () => clearTimeout(t);
  }, [lost]);
  return (
    <>
      <Canvas
        key={gen}
        className="canvas3d"
        frameloop="demand"
        shadows="percentage"
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{ fov: 50, near: 0.05, far: 80, position: [2, 1.7, 4] }}
        gl={{ antialias: true, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.15, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
        onCreated={({ gl, camera, scene }) => {
          if (import.meta.env.DEV) Object.assign(globalThis, { __gl: gl, __cam: camera, __scene: scene });
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); });
          gl.domElement.addEventListener('webglcontextrestored', () => setLost(false));
        }}
      >
        <OrbitControls makeDefault enableDamping dampingFactor={0.14} zoomSpeed={0.9} panSpeed={0.9}
          enableRotate={freeCam || walk} enableZoom={freeCam && !walk} enablePan={freeCam && !walk}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          rotateSpeed={walk ? -0.45 : 0.85}
          minPolarAngle={walk ? Math.PI * 0.25 : 0} maxPolarAngle={walk ? Math.PI * 0.75 : Math.PI * 0.495}
          minDistance={walk ? 0.01 : 0.6} maxDistance={walk ? 0.3 : 14} />
        <Kitchen link={link} />
        <Prewarm />
      </Canvas>
      {lost && <div className="lost">מרענן את התצוגה…</div>}
      <SlotButtons slots={slots} link={link} />
    </>
  );
}

/** Compile all shaders ahead of time (in the background where supported), so a tap never waits for it. */
function Prewarm() {
  const { gl, scene, camera } = useThree();
  const project = useApp((s) => s.project);
  useEffect(() => {
    const t = setTimeout(() => {
      const r = gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
      void r.compileAsync?.(scene, camera).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [gl, scene, camera, project]);
  return null;
}
