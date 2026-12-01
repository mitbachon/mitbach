import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { DenoiseMaterial, GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';
import { useApp } from '../store';
import type { BuildResult } from './builder';
import { viewer } from './viewerApi';

const isMobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/**
 * Owns the render loop (priority 1): normal raster frames, or progressive path tracing
 * while "realistic render" is on. Also answers snapshot requests from the UI.
 */
export function PathTraceDriver({ res }: { res: BuildResult }) {
  const { gl, scene, camera, invalidate } = useThree();
  const setDpr = useThree((s) => s.setDpr);
  const controls = useThree((s) => s.controls) as unknown as THREE.EventDispatcher<{ change: object }> | null;
  const pt = useApp((s) => s.pathTrace);
  const night = useApp((s) => s.night);
  const quality = useApp((s) => s.ptQuality);
  const exposure = useApp((s) => s.exposure);
  const tracer = useRef<WebGLPathTracer | null>(null);

  // brightness applies to both the path tracer and the fallback image
  useEffect(() => {
    if (!pt) return;
    const prevExp = gl.toneMappingExposure;
    gl.toneMappingExposure = exposure;
    invalidate();
    return () => { gl.toneMappingExposure = prevExp; invalidate(); };
  }, [pt, exposure, gl, invalidate]);

  useEffect(() => { viewer.invalidate = invalidate; }, [invalidate]);

  useEffect(() => {
    if (!pt) return;
    let cancelled = false;
    viewer.samples = 0;
    viewer.ptReady = false;
    viewer.ptFallback = false;
    // more samples = less grain; the picture keeps getting cleaner until the target
    viewer.ptTarget = quality === 'high' ? (isMobile ? 700 : 1500) : isMobile ? 260 : 500;
    // the render uses the screen's full sharpness (phones: up to 2×, computers: up to 2.5×)
    const prevDpr = gl.getPixelRatio();
    const sharp = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 2, isMobile ? 2 : 2.5);
    if (sharp > prevDpr) setDpr(sharp);
    // Path tracing needs WebGL2 with float render targets. Some phones (older iPhones) lack them:
    // show a high-resolution, soft-shadowed raster image instead of a broken one.
    const ctx = gl.getContext();
    const capable = typeof WebGL2RenderingContext !== 'undefined' && ctx instanceof WebGL2RenderingContext && !!ctx.getExtension('EXT_color_buffer_float');
    const fallback = (reason: string) => {
      console.warn('realistic render: using the high-quality image instead (' + reason + ')');
      viewer.ptFallback = true;
      viewer.ptReady = true;
      tracer.current = null;
      setDpr(Math.min(isMobile ? 2 : 2.5, Math.max(2, prevDpr)));
      gl.shadowMap.needsUpdate = true;
      invalidate();
      return () => { if (gl.getPixelRatio() !== prevDpr) setDpr(prevDpr); };
    };
    if (!capable) {
      const undo = fallback('no float render targets');
      return () => { cancelled = true; undo(); viewer.ptFallback = false; viewer.ptReady = false; invalidate(); };
    }
    const warn = console.warn;
    // the library logs a deprecation notice for the WebGL tracer; it is the one that works with WebGL
    console.warn = (...a: unknown[]) => { if (typeof a[0] === 'string' && a[0].includes('deprecated')) return; warn(...a); };
    const t = new WebGLPathTracer(gl);
    console.warn = warn;
    t.bounces = quality === 'high' ? 8 : 5;
    t.filterGlossyFactor = 0.5;
    t.minSamples = 1;
    t.renderDelay = 0;
    t.fadeDuration = 400;
    t.dynamicLowRes = true;
    // tiles keep the phone responsive while every pixel is traced at full resolution
    t.tiles.set(isMobile ? 4 : 3, isMobile ? 4 : 3);
    // all textures are packed into one array of this size (stone veins, floor, wood)
    t.textureSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    t.renderScale = 1;
    // light edge-aware denoise that fades out as samples accumulate; also applies tone mapping
    const dn = new FullScreenQuad(new DenoiseMaterial({ premultipliedAlpha: gl.getContextAttributes()?.premultipliedAlpha }));
    const dm = dn.material as DenoiseMaterial & { map: THREE.Texture | null; opacity: number; sigma: number; threshold: number; kSigma: number };
    // until the traced picture is clean, keep showing the sharp normal picture (no grain, no blur);
    // then the realistic one takes over, and keeps getting cleaner
    const showAt = isMobile ? 48 : 32;
    t.renderToCanvasCallback = (target, renderer, quad) => {
      const n = t.samples;
      if (n < showAt) {
        const ac = renderer.autoClear;
        renderer.autoClear = true;
        renderer.render(scene, camera);
        renderer.autoClear = ac;
        return;
      }
      // once the picture is clean, show it as is: no smoothing, every detail sharp
      if (n >= 120) { quad.render(renderer); return; }
      dm.map = target.texture;
      dm.opacity = (quad.material as THREE.ShaderMaterial & { opacity: number }).opacity;
      dm.blending = (quad.material as THREE.Material).blending;
      dm.transparent = dm.opacity < 1;
      dm.sigma = n < 64 ? 1.6 : 1.1;
      dm.threshold = n < 64 ? 0.035 : 0.02;
      dm.kSigma = 1;
      const ac = renderer.autoClear;
      renderer.autoClear = false;
      dn.render(renderer);
      renderer.autoClear = ac;
    };
    const prev = { env: scene.environment, bg: scene.background, ei: scene.environmentIntensity };
    const sky = new GradientEquirectTexture(128);
    sky.topColor.set(night ? '#2a3140' : '#ffffff');
    sky.bottomColor.set(night ? '#0d0f12' : '#e4ded5');
    sky.exponent = 1.6;
    sky.update();
    scene.environment = sky;
    const glow: [THREE.MeshStandardMaterial, number][] = [];
    viewer.ptShowAt = showAt;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && m.userData?.rasterGlow && !glow.some(([x]) => x === m)) { glow.push([m, m.emissiveIntensity]); m.emissiveIntensity = 0; }
    });
    scene.environmentIntensity = night ? 0.06 : 1.15;
    const onChange = () => { t.updateCamera(); invalidate(); };
    controls?.addEventListener('change', onChange);
    // build the BVH after the "preparing" message had a chance to paint
    const timer = setTimeout(() => {
      if (cancelled) return;
      try {
        t.setScene(scene, camera);
        tracer.current = t;
        viewer.ptReady = true;
        invalidate();
      } catch (e) {
        console.warn('path tracing unavailable, using the high-quality fallback', e);
        undoFallback = fallback('scene setup failed');
      }
    }, 60);
    // if, after the shaders compiled, 40 s of rendering give no full sample, the GPU cannot keep up
    let renderingSince = 0;
    const watchdog = setInterval(() => {
      const tr = tracer.current;
      if (cancelled || !tr || viewer.ptFallback) return;
      if ((tr as unknown as { isCompiling: boolean }).isCompiling) { renderingSince = 0; return; }
      if (!renderingSince) renderingSince = performance.now();
      if (viewer.samples < 1 && performance.now() - renderingSince > 60000) { tracer.current = null; undoFallback = fallback('too slow'); }
    }, 1000);
    let undoFallback: (() => void) | null = null;
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearInterval(watchdog);
      undoFallback?.();
      viewer.ptFallback = false;
      controls?.removeEventListener('change', onChange);
      tracer.current = null;
      viewer.ptReady = false;
      t.dispose();
      dn.dispose();
      dm.dispose();
      sky.dispose();
      scene.environment = prev.env;
      scene.background = prev.bg;
      scene.environmentIntensity = prev.ei;
      glow.forEach(([m, v]) => { m.emissiveIntensity = v; });
      if (gl.getPixelRatio() !== prevDpr) setDpr(prevDpr);
      invalidate();
    };
  }, [pt, res, night, quality, gl, scene, camera, controls, invalidate, setDpr]);

  useFrame(() => {
    const t = tracer.current;
    if (pt && t) {
      // stop refining once the target is reached (saves battery); still redraw for snapshots
      t.pausePathTracing = t.samples >= viewer.ptTarget;
      try {
        t.renderSample();
      } catch (e) {
        console.warn('path tracer stopped:', e instanceof Error ? e.message : String(e));
        tracer.current = null;
        viewer.ptFallback = true;
      }
      viewer.samples = t.samples;
      if (!t.pausePathTracing) invalidate();
    } else {
      gl.render(scene, camera);
    }
    if (viewer.queue.length) {
      const url = gl.domElement.toDataURL('image/png');
      viewer.queue.splice(0).forEach((r) => r(url));
    }
  }, 1);
  return null;
}
