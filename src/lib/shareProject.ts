import { shareUrl } from '../model/share';
import { toast, useApp } from '../store';

export async function shareProject() {
  const url = shareUrl(useApp.getState().project);
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share && matchMedia('(pointer: coarse)').matches) {
    try { await nav.share({ title: useApp.getState().project.name, url }); return; } catch { /* cancelled */ }
  }
  try { await navigator.clipboard.writeText(url); toast('הקישור הועתק. כל הסידור שמור בתוכו.'); }
  catch { prompt('העתיקו את הקישור:', url); }
}

