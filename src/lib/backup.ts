/** One file with every kitchen on this device (plans, sketches, photos): the safest copy there is. */
import { normalizeProject } from '../model/normalize';
import type { Project } from '../model/types';
import { downloadBlob } from './files';
import { storage } from './storage';

interface BackupFile {
  app: 'kitchen-planner';
  kind: 'all';
  version: 1;
  at: number;
  kitchens: { project: Project; sketch?: string; photos?: Record<string, string> }[];
}

export async function buildBackup(): Promise<{ blob: Blob; name: string; count: number }> {
  const index = (await storage.index()) ?? [];
  const kitchens: BackupFile['kitchens'] = [];
  for (const m of index) {
    const project = await storage.project(m.id);
    if (!project) continue;
    kitchens.push({ project, sketch: (await storage.sketch(m.id)) ?? undefined, photos: await storage.photos(m.id) });
  }
  const data: BackupFile = { app: 'kitchen-planner', kind: 'all', version: 1, at: Date.now(), kitchens };
  const d = new Date();
  const name = `גיבוי מטבחים ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}.json`;
  return { blob: new Blob([JSON.stringify(data)], { type: 'application/json' }), name, count: kitchens.length };
}

/** save the backup: the phone's share sheet (Drive, WhatsApp, Files) where there is one, else a download */
export async function saveBackup(): Promise<number> {
  const { blob, name, count } = await buildBackup();
  const file = new File([blob], name, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  let done = false;
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: name }); done = true; } catch (e) { if ((e as Error).name === 'AbortError') return -1; }
  }
  if (!done) downloadBlob(blob, name);
  storage.setPref('lastBackupFile', Date.now());
  return count;
}

/** kitchens in a backup file (or a single-project file) */
export function readBackup(text: string): { project: Project; sketch: string | null; photos: Record<string, string> }[] {
  const data = JSON.parse(text);
  const list = data?.kind === 'all' && Array.isArray(data.kitchens) ? data.kitchens : [data];
  return list.map((k: { project?: unknown; sketch?: unknown; photos?: unknown }) => ({
    project: normalizeProject(k.project ?? k),
    sketch: typeof k.sketch === 'string' && k.sketch.startsWith('data:image/') ? k.sketch : null,
    photos: Object.fromEntries(Object.entries((k.photos && typeof k.photos === 'object' ? k.photos : {}) as Record<string, unknown>)
      .filter(([s, v]) => ['floor', 'splash', 'counter'].includes(s) && typeof v === 'string' && v.startsWith('data:image/'))) as Record<string, string>,
  }));
}
