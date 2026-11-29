import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { select, useApp, type CamView } from '../store';
import { buildKitchen, SHADOW_CASTERS, type BuildResult } from './builder';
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
      {res.leds.map((l, i) => (
        <rectAreaLight key={i} args={[0xffc98f, night ? 14 : 5, l.length, 0.03]} position={l.center} rotation={[-Math.PI / 2, l.rotY, 0, 'YXZ']} />
      ))}
      {night && res.downlights.map((p, i) => (
        <spotLight key={i} position={p} intensity={7} angle={Math.PI / 3.2} penumbra={0.75} decay={2} distance={0} color={0xffe2c2}
          target-position={[p.x, 0, p.z]} />
      ))}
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

/** Tap (not drag) on a cabinet selects it. */
function Picker({ res }: { res: BuildResult }) {
  const { gl, camera } = useThree();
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
    return g;
  }, [res]);
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const v = new THREE.Vector2();
    let down: { x: number; y: number; t: number } | null = null;
    const pd = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const pu = (e: PointerEvent) => {
      if (!down || useApp.getState().pathTrace) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved > 8 || dt > 600) return;
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, camera);
      const hit = ray.intersectObjects(group.children, false)[0];
      if (hit) select({ ...(hit.object.userData as { wall: 'A'; row: 'base'; id: string }) });
      else select(null);
    };
    el.addEventListener('pointerdown', pd);
    el.addEventListener('pointerup', pu);
    return () => { el.removeEventListener('pointerdown', pd); el.removeEventListener('pointerup', pu); };
  }, [gl, camera, group]);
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
  useFrame(() => { if (controls) controls.target.clamp(lo, hi); });
  return (
    <>
      <Environment night={night} />
      <Meshes res={res} mats={mats} />
      <Lights res={res} night={night} />
      <SpotTargets />
      <Highlight res={res} />
      <Labels res={res} />
      <Picker res={res} />
      <CameraRig res={res} />
      <PathTraceDriver res={res} />
    </>
  );
}

export default function Viewer3D() {
  const [lost, setLost] = useState(false);
  if (!rectInit) { RectAreaLightUniformsLib.init(); rectInit = true; }
  return (
    <>
      <Canvas
        className="canvas3d"
        frameloop="demand"
        shadows="percentage"
        dpr={[1, isMobile ? 2 : 2]}
        camera={{ fov: 50, near: 0.05, far: 80, position: [2, 1.7, 4] }}
        gl={{ antialias: true, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.15, outputColorSpace: THREE.SRGBColorSpace, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); });
          gl.domElement.addEventListener('webglcontextrestored', () => setLost(false));
        }}
      >
        <OrbitControls makeDefault enableDamping dampingFactor={0.12} maxPolarAngle={Math.PI * 0.495} minDistance={0.6} maxDistance={14} />
        <Kitchen />
      </Canvas>
      {lost && <div className="lost">התצוגה התלת־ממדית אותחלה מחדש. אם המסך ריק, רעננו את הדף.</div>}
    </>
  );
}
