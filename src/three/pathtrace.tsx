import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GradientEquirectTexture, WebGLPathTracer } from 'three-gpu-pathtracer';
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
  const controls = useThree((s) => s.controls) as unknown as THREE.EventDispatcher<{ change: object }> | null;
  const pt = useApp((s) => s.pathTrace);
  const night = useApp((s) => s.night);
  const tracer = useRef<WebGLPathTracer | null>(null);

  useEffect(() => { viewer.invalidate = invalidate; }, [invalidate]);

  useEffect(() => {
    if (!pt) return;
    let cancelled = false;
    viewer.samples = 0;
    viewer.ptReady = false;
    const warn = console.warn;
    // the library logs a deprecation notice for the WebGL tracer; it is the one that works with WebGL
    console.warn = (...a: unknown[]) => { if (typeof a[0] === 'string' && a[0].includes('deprecated')) return; warn(...a); };
    const t = new WebGLPathTracer(gl);
    console.warn = warn;
    t.bounces = 6;
    t.filterGlossyFactor = 0.5;
    t.minSamples = 1;
    t.renderDelay = 0;
    t.fadeDuration = 400;
    t.dynamicLowRes = true;
    t.tiles.set(isMobile ? 3 : 2, isMobile ? 3 : 2);
    t.renderScale = isMobile ? 0.5 : gl.getPixelRatio() > 1 ? 0.75 : 1;
    const prev = { env: scene.environment, bg: scene.background, ei: scene.environmentIntensity };
    const sky = new GradientEquirectTexture(128);
    sky.topColor.set(night ? '#2a3140' : '#ffffff');
    sky.bottomColor.set(night ? '#0d0f12' : '#e4ded5');
    sky.exponent = 1.6;
    sky.update();
    scene.environment = sky;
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
        console.error(e);
        useApp.setState({ pathTrace: false });
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controls?.removeEventListener('change', onChange);
      tracer.current = null;
      viewer.ptReady = false;
      t.dispose();
      sky.dispose();
      scene.environment = prev.env;
      scene.background = prev.bg;
      scene.environmentIntensity = prev.ei;
      invalidate();
    };
  }, [pt, res, night, gl, scene, camera, controls, invalidate]);

  useFrame(() => {
    const t = tracer.current;
    if (pt && t) {
      t.renderSample();
      viewer.samples = t.samples;
      invalidate();
    } else {
      gl.render(scene, camera);
      if (pt) invalidate();
    }
    if (viewer.queue.length) {
      const url = gl.domElement.toDataURL('image/png');
      viewer.queue.splice(0).forEach((r) => r(url));
    }
  }, 1);
  return null;
}
