// Install prompt + service worker registration for Polka.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export const canInstall = () => !!deferred;
export const onInstallChange = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export async function promptInstall() {
  if (!deferred) return false;
  await deferred.prompt();
  const choice = await deferred.userChoice;
  deferred = null;
  notify();
  return choice.outcome === "accepted";
}

export function initPwa() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { __bip?: InstallEvent };
  if (w.__bip) deferred = w.__bip;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
  // The Lovable editor preview runs inside a frame; service workers only run on the real site.
  const inFrame = window.self !== window.top;
  if ("serviceWorker" in navigator && !inFrame) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}
