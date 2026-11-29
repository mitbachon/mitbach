import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { applyPlacement, select, toast, useApp, type CamView } from '../store';
import { placeCabinet } from '../model/placement';
import { computeLayout, framePoint } from '../model/layout';
import type { Project, Selection } from '../model/types';
import { storage } from '../lib/storage';
import { buildKitchen, LED_POOL, SHADOW_CASTERS, SPOT_POOL, type BuildResult } from './builder';
import { Materials, type MatKey } from './materials';
import { PathTraceDriver } from './pathtrace';
import { viewer } from './viewerApi';

const isMobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DAY_BG = new THREE.Color('#e3e7ea');
const NIGHT_BG = new THREE.Color('#1b1f24');

let rectInit = false;

function geometryKey(p: ReturnType<typeof useApp.getState>['project']) {
  return JSON.stringify([p.room, p.walls, p.dims, p.finish.handle, p.finish.upperFront, p.finish.islandFront, p.finish.decor]);
}

function Meshes({ res, mats }: { res: BuildResult; mats: Materials }) {
  const wallRefs = useRef<(THREE.Group | null)[]>([]);
  const camera = useThree((s) => s.camera);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    // hide walls the camera is behind (dollhouse view)
    res.wallGeos.forEach((w, i) => {
      const g = wallRefs.current[i];
      if (!g) return;
      tmp.copy(camera.position).sub(w.point);
      g.visible = tmp.dot(w.normal) > -0.05;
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
        return <rectAreaLight key={i} args={[0xffc98f, 1, 0.1, 0.03]} intensity={l ? (night ? 14 : 5) * Math.max(1, l.length / 1.2) : 0}
          width={l ? l.length : 0.01} height={0.03} position={l ? l.center : [0, -5, 0]} rotation={[-Math.PI / 2, l ? l.rotY : 0, 0, 'YXZ']} />;
      })}
      {night && Array.from({ length: SPOT_POOL }, (_, i) => {
        const p = res.downlights[i];
        return <spotLight key={i} position={p ?? [0, -5, 0]} intensity={p ? 7 : 0} angle={Math.PI / 3.2} penumbra={0.75} decay={2} distance={0} color={0xffe2c2}
          target-position={p ? [p.x, 0, p.z] : [0, -6, 0]} />;
      })}
    </>
  );
}

function SpotTargets() {
  // spotLight targets need to be in the scene graph to update their matrices
  const { scene } = useThree();
  useFrame(() => {
    scene.traverse((o) => { if ((o as THREE.SpotLight).isSpotLight) (o as THREE.SpotLight).target.updateMatrixWorld(); });
  });
  return null;
}

function Highlight({ res }: { res: BuildResult }) {
  const sel = useApp((s) => s.sel);
  const pt = useApp((s) => s.pathTrace);
  const info = sel && res.picks.find((p) => p.id === sel.id);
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
  const show = useApp((s) => s.showDims);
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

/** While dragging: where the cabinet can go (light) and the empty spaces (green). */
function DragSlots() {
  const dragging = useApp((s) => s.dragging);
  const sel = useApp((s) => s.sel);
  const project = useApp((s) => s.project);
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  if (!dragging || !sel) return null;
  const d = project.dims;
  const layout = computeLayout(project);
  const boxes: { key: string; pos: THREE.Vector3; size: THREE.Vector3; rot: number; free: boolean }[] = [];
  for (const wl of layout.walls) {
    if (sel.row === 'upper' && wl.island) continue;
    const r = sel.row === 'upper' ? wl.upper : wl.base;
    const [h0, h1] = sel.row === 'upper' ? [d.upperBottom, d.upperTop] : [0, d.counterTop];
    const depth = sel.row === 'upper' ? d.upperDepth : d.baseDepth;
    const f = wl.frame;
    const rot = Math.atan2(-f.dy, f.dx);
    const add = (a: number, b: number, free: boolean, key: string) => {
      if (b - a < 1) return;
      const [x, y] = framePoint(f, (a + b) / 2, depth / 2 + 1);
      boxes.push({ key, pos: new THREE.Vector3(x / 100, (h0 + h1) / 200, y / 100), size: new THREE.Vector3((b - a) / 100, (h1 - h0) / 100 + 0.01, (depth + 3) / 100), rot, free });
    };
    add(r.start, r.end, false, wl.id + 'zone');
    // empty spaces between cabinets (and tall units, for the upper row)
    const solid = [...r.units.filter((u) => u.cab.id !== sel.id && !u.def.empty).map((u) => [u.u0, u.u1]), ...r.blocked.map((b) => [b.u0, b.u1])].sort((a, b) => a[0] - b[0]);
    let at = r.start;
    solid.forEach(([a, b], i) => { if (a - at >= 10) add(at, Math.min(a, r.end), true, wl.id + 'g' + i); at = Math.max(at, b); });
    if (r.end - at >= 10) add(at, r.end, true, wl.id + 'end');
  }
  return (
    <group>
      {boxes.map((b) => (
        <mesh key={b.key} geometry={geo} position={b.pos} scale={b.size} rotation={[0, b.rot, 0]} renderOrder={4}>
          <meshBasicMaterial color={b.free ? '#3e9d5a' : '#d9a45b'} transparent opacity={b.free ? 0.28 : 0.1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Tap a cabinet to select it. Long-press a cabinet and drag to move it: it snaps into the
 * order of its row, on whichever wall the finger is over (base / tall stay low, uppers stay high).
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
      m.userData = { wall: p.wall, row: p.row, id: p.id };
      g.add(m);
    }
    g.updateMatrixWorld(true);
    g.userData.dispose = () => { box.dispose(); mat.dispose(); };
    return g;
  }, [res]);
  useEffect(() => () => (group.userData.dispose as () => void)(), [group]);
  // listeners stay attached while the kitchen rebuilds during a drag
  const groupRef = useRef(group);
  groupRef.current = group;
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    let down: { x: number; y: number; t: number } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let drag: Selection | null = null;
    let dragBase: Project | null = null;
    let dragStart: Selection | null = null;
    let lastKey = '';
    let pointers = 0;
    const toNdc = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      v.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
    };
    const pickAt = (x: number, y: number) => {
      toNdc(x, y);
      return ray.intersectObjects(groupRef.current.children, false)[0];
    };
    const endDrag = () => {
      if (!drag) return;
      const moved = dragBase !== null && useApp.getState().project !== dragBase;
      drag = null;
      dragBase = null;
      viewer.dragging = false;
      useApp.setState({ dragging: false });
      if (moved) toast('הארון הוזז', true);
      if (controls) controls.enabled = true;
      el.style.cursor = '';
    };
    const pd = (e: PointerEvent) => {
      pointers++;
      if (pointers > 1 || useApp.getState().pathTrace) { down = null; if (timer) clearTimeout(timer); return; }
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
      timer = setTimeout(() => {
        if (!down) return;
        const hit = pickAt(down.x, down.y);
        if (!hit) return;
        const s = hit.object.userData as Selection;
        drag = { ...s };
        dragStart = { ...s };
        dragBase = useApp.getState().project;
        lastKey = '';
        viewer.dragging = true;
        useApp.setState({ dragging: true });
        if (controls) controls.enabled = false;
        el.style.cursor = 'grabbing';
        select(drag);
        try { navigator.vibrate?.(15); } catch { /* not supported */ }
        if (!storage.pref('dragTip', false)) { toast('גוררים את הארון למקום החדש ומשחררים'); storage.setPref('dragTip', true); }
      }, 430);
    };
    const pm = (e: PointerEvent) => {
      if (down && !drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 && timer) { clearTimeout(timer); timer = null; }
      if (!drag) return;
      e.preventDefault();
      const p = useApp.getState().project;
      const d = p.dims;
      toNdc(e.clientX, e.clientY);
      const layout = computeLayout(p);
      // the first cabinet-front plane the finger points at decides the wall and the position on it
      let best: { wl: (typeof layout.walls)[number]; u: number; score: number } | null = null;
      const hitPt = new THREE.Vector3();
      for (const wl of layout.walls) {
        if (drag.row === 'upper' && wl.island) continue;
        const f = wl.frame, L = wl.wall.length;
        const depth = drag.row === 'upper' ? d.upperDepth : d.baseDepth;
        const n = new THREE.Vector3(f.nx, 0, f.ny);
        if (ray.ray.direction.dot(n) >= -0.02) continue; // seen from behind
        const origin = new THREE.Vector3((f.sx + f.nx * depth) / 100, 0, (f.sy + f.ny * depth) / 100);
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin);
        if (!ray.ray.intersectPlane(plane, hitPt)) continue;
        const px = hitPt.x * 100, py = hitPt.z * 100, h = hitPt.y * 100;
        const u = (px - f.sx) * f.dx + (py - f.sy) * f.dy;
        if (u < -60 || u > L + 60 || h < -250 || h > p.room.ceiling + 20) continue;
        const score = ray.ray.origin.distanceTo(hitPt);
        if (!best || score < best.score) best = { wl, u, score };
      }
      if (!best || !dragBase) return;
      // free placement, always computed from the kitchen as it was when the drag started
      const cabW = dragBase.walls[dragStart!.wall][drag.row].find((c) => c.id === drag!.id)?.w ?? 60;
      const x = Math.round(best.u - cabW / 2);
      const key = best.wl.id + ':' + x;
      if (key === lastKey) return;
      lastKey = key;
      applyPlacement(placeCabinet(dragBase, dragStart!, best.wl.id, x), { ...drag, wall: best.wl.id }, 'drag' + drag.id);
      drag = { ...drag, wall: best.wl.id };
    };
    const pu = (e: PointerEvent) => {
      pointers = Math.max(0, pointers - 1);
      if (timer) { clearTimeout(timer); timer = null; }
      if (drag) { endDrag(); down = null; return; }
      if (!down || useApp.getState().pathTrace) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved > 8 || dt > 600) return;
      const hit = pickAt(e.clientX, e.clientY);
      if (hit) select({ ...(hit.object.userData as Selection) });
      else select(null);
    };
    const cancel = () => { pointers = Math.max(0, pointers - 1); if (timer) clearTimeout(timer); timer = null; down = null; endDrag(); };
    const noMenu = (e: Event) => e.preventDefault();
    // OrbitControls ignores pointercancel: a cancelled touch stays "down" and the next single
    // finger is read as a second one (zoom instead of rotate). Release it, and clear stale ones.
    type OC = { _pointers?: number[]; _onPointerUp?: (e: PointerEvent) => void; state?: number };
    const oc = controls as unknown as OC | null;
    const releaseStale = (e: PointerEvent) => {
      if (oc?._pointers?.includes(e.pointerId)) oc._onPointerUp?.(e);
    };
    const freshStart = (e: PointerEvent) => {
      if (e.isPrimary && oc?._pointers && oc._pointers.length > 0) { oc._pointers.length = 0; oc.state = -1; }
    };
    el.addEventListener('pointercancel', releaseStale);
    el.addEventListener('pointerdown', freshStart, { capture: true });
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointermove', pm);
    el.addEventListener('pointerup', pu);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('contextmenu', noMenu);
    return () => {
      el.removeEventListener('pointerdown', pd);
      el.removeEventListener('pointermove', pm);
      el.removeEventListener('pointerup', pu);
      el.removeEventListener('pointercancel', cancel);
      el.removeEventListener('contextmenu', noMenu);
      el.removeEventListener('pointercancel', releaseStale);
      el.removeEventListener('pointerdown', freshStart, { capture: true });
      endDrag();
    };
  }, [gl, camera, controls]);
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

  useEffect(() => {
    if (!controls) return;
    const stop = () => { glide.current = null; };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  // focus the selected cabinet, in the part of the view the editor does not cover
  const selId = useApp((s) => s.sel?.id);
  useEffect(() => {
    if (!selId || !controls || viewer.dragging || useApp.getState().pathTrace) return;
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

  // shift the picture up by half the editor's height so the focus stays visible
  const offset = useRef(0);
  useFrame(() => {
    const pc = camera as THREE.PerspectiveCamera;
    const st = useApp.getState();
    const want = st.sel && !st.pathTrace && !st.dragging ? viewer.bottomInset / 2 : 0;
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

function Kitchen() {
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
      <SpotTargets />
      <Highlight res={res} />
      <Labels res={res} />
      <Picker res={res} />
      <DragSlots />
      <CameraRig res={res} />
      <PathTraceDriver res={res} />
    </>
  );
}

export default function Viewer3D() {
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
        onCreated={({ gl }) => {
          if (import.meta.env.DEV) (globalThis as unknown as { __gl: unknown }).__gl = gl;
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); });
          gl.domElement.addEventListener('webglcontextrestored', () => setLost(false));
        }}
      >
        <OrbitControls makeDefault enableDamping dampingFactor={0.14} rotateSpeed={0.85} zoomSpeed={0.9} panSpeed={0.9}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          maxPolarAngle={Math.PI * 0.495} minDistance={0.6} maxDistance={14} />
        <Kitchen />
        <Prewarm />
      </Canvas>
      {lost && <div className="lost">מרענן את התצוגה…</div>}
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
