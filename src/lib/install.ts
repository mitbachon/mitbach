/** "Install as an app": Android/Chrome/Samsung Internet give us a prompt; iPhone needs instructions. */
type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BIPEvent;
    listeners.forEach((f) => f());
  });
  addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()); });
}

export const install = {
  canPrompt: () => !!deferred,
  onChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
  async prompt() {
    if (!deferred) return false;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    return outcome === 'accepted';
  },
  isIOS: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  isStandalone: () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
};
