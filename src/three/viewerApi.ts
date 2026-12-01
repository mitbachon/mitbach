import type { BuildResult } from './builder';

/** Bridge between the React UI and the WebGL canvas (snapshots, path-tracer progress). */
export const viewer = {
  result: null as BuildResult | null,
  samples: 0,
  ptReady: false,
  /** samples at which the render is considered finished */
  ptTarget: 0,
  /** samples before the traced picture replaces the normal one */
  ptShowAt: 32,
  /** this device cannot path trace: a high-quality raster image is shown instead */
  ptFallback: false,
  /** height (px) of the editor covering the bottom of the 3D view */
  bottomInset: 0,
  /** a cabinet is being dragged: the camera must not jump to it */
  dragging: false,
  invalidate: null as null | (() => void),
  /** on-screen camera buttons (set by the 3D view while it is open) */
  orbit: null as null | ((dir: number) => void),
  zoom: null as null | ((factor: number) => void),
  /** walking inside: metres forward (negative = back), and turning on the spot */
  walk: null as null | ((m: number) => void),
  turn: null as null | ((dir: number) => void),
  queue: [] as ((url: string) => void)[],
  /** PNG of the next rendered frame */
  capture(): Promise<string> {
    return new Promise((resolve) => {
      this.queue.push(resolve);
      this.invalidate?.();
    });
  },
};

if (import.meta.env.DEV) (globalThis as unknown as { __viewer: typeof viewer }).__viewer = viewer;
