import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { normalizeProject } from './normalize';
import type { Project } from './types';

/**
 * Compact form for links: cabinet ids are dropped (regenerated on load),
 * everything else is kept, then lz-string compressed into the URL hash.
 */
export function encodeProject(p: Project): string {
  const slim = {
    ...p,
    id: undefined,
    updatedAt: undefined,
    walls: Object.fromEntries(Object.entries(p.walls).map(([k, w]) => [k, {
      length: w.length,
      openings: w.openings.map(({ id: _id, ...o }) => o),
      base: w.base.map(({ id: _id, ...c }) => c),
      upper: w.upper.map(({ id: _id, ...c }) => c),
    }])),
  };
  return compressToEncodedURIComponent(JSON.stringify(slim));
}

export function decodeProject(s: string): Project | null {
  try {
    const json = decompressFromEncodedURIComponent(s);
    if (!json) return null;
    return normalizeProject(JSON.parse(json));
  } catch {
    return null;
  }
}

export function shareUrl(p: Project, base = location.href): string {
  const u = new URL(base);
  u.hash = 'p=' + encodeProject(p);
  return u.toString();
}

export function readShareHash(hash = location.hash): Project | null {
  const m = /[#&]p=([^&]+)/.exec(hash);
  return m ? decodeProject(m[1]) : null;
}
