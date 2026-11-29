import type { BuildResult } from './builder';

/** Bridge between the React UI and the WebGL canvas (snapshots, path-tracer progress). */
export const viewer = {
  result: null as BuildResult | null,
  samples: 0,
  ptReady: false,
  /** samples at which the render is considered finished */
  ptTarget: 0,
  /** this device cannot path trace: a high-quality raster image is shown instead */
  ptFallback: false,
  invalidate: null as null | (() => void),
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
