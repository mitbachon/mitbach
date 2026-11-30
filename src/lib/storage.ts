/** Browser-only persistence: IndexedDB through idb-keyval, falling back to memory. */
import { createStore, del, get, set } from 'idb-keyval';
import type { Project } from '../model/types';

export interface Backup { at: number; project: Project }
export interface TrashItem { meta: ProjectMeta; deletedAt: number }

export interface ProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  shape: string;
  group?: string;
  variant?: string;
}

let store: ReturnType<typeof createStore> | null = null;
const mem = new Map<string, unknown>();
function db() {
  if (store) return store;
  try {
    if (typeof indexedDB !== 'undefined') store = createStore('kitchen-planner', 'kv');
  } catch { store = null; }
  return store;
}

async function g<T>(k: string): Promise<T | undefined> {
  const s = db();
  if (!s) return mem.get(k) as T | undefined;
  try { return await get<T>(k, s); } catch { return mem.get(k) as T | undefined; }
}
/** last write failed (storage full / blocked): the app warns the user */
export const saveHealth = { ok: true };
async function p(k: string, v: unknown) {
  mem.set(k, v);
  const s = db();
  if (!s) return;
  try { await set(k, v, s); saveHealth.ok = true; } catch { saveHealth.ok = false; /* quota / private mode: memory only */ }
}
async function d(k: string) {
  mem.delete(k);
  const s = db();
  if (!s) return;
  try { await del(k, s); } catch { /* ignore */ }
}

export const storage = {
  index: () => g<ProjectMeta[]>('index'),
  setIndex: (list: ProjectMeta[]) => p('index', list),
  project: (id: string) => g<Project>('p:' + id),
  saveProject: (pr: Project) => p('p:' + pr.id, pr),
  deleteProject: async (id: string) => { await d('p:' + id); await d('s:' + id); await d('t:' + id); await d('b:' + id); for (const k of ['floor', 'splash', 'counter']) await d(`ph:${id}:${k}`); },
  photos: async (id: string) => {
    const out: Record<string, string> = {};
    for (const k of ['floor', 'splash', 'counter']) { const v = await g<string>(`ph:${id}:${k}`); if (v) out[k] = v; }
    return out;
  },
  savePhoto: (id: string, slot: string, dataUrl: string | null) => (dataUrl ? p(`ph:${id}:${slot}`, dataUrl) : d(`ph:${id}:${slot}`)),
  /** restore points: the last versions of a project */
  backups: (id: string) => g<Backup[]>('b:' + id).then((x) => x ?? []),
  saveBackups: (id: string, list: Backup[]) => p('b:' + id, list),
  trash: () => g<TrashItem[]>('trash').then((x) => x ?? []),
  setTrash: (list: TrashItem[]) => p('trash', list),
  /** ask the browser not to clear our data when space runs low (iPhone, Android) */
  persist: async () => { try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; } },
  thumb: (id: string) => g<string>('t:' + id),
  saveThumb: (id: string, dataUrl: string) => p('t:' + id, dataUrl),
  sketch: (id: string) => g<string>('s:' + id),
  saveSketch: (id: string, dataUrl: string | null) => (dataUrl ? p('s:' + id, dataUrl) : d('s:' + id)),
  currentId: () => { try { return localStorage.getItem('kp:current'); } catch { return null; } },
  setCurrentId: (id: string) => { try { localStorage.setItem('kp:current', id); } catch { /* ignore */ } },
  pref: <T>(k: string, def: T): T => { try { const v = localStorage.getItem('kp:pref:' + k); return v === null ? def : JSON.parse(v); } catch { return def; } },
  setPref: (k: string, v: unknown) => { try { localStorage.setItem('kp:pref:' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};
