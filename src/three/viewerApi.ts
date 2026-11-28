import type { BuildResult } from './builder';

/** Bridge between the React UI and the WebGL canvas (snapshots, path-tracer progress). */
export const viewer = {
  result: null as BuildResult | null,
  samples: 0,
  ptReady: false,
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
