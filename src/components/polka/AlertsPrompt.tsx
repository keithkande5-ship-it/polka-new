import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { Btn3D } from "@/components/polka/ui";
import { pushSupported, isStandalone, isIOS, getSubscription, enablePush } from "@/lib/push-client";
import { canInstall, onInstallChange, promptInstall } from "@/lib/pwa";

// Asks signed-in traders to turn on alerts (and install the app when the phone allows it).
// If they close it, it waits 3 days before asking again.
const KEY = "polka-alerts-prompt-dismissed";
const WAIT_DAYS = 3;

export function AlertsPrompt() {
  const { user } = useStore();
  const signedIn = !!user;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installable, setInstallable] = useState(false);
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false);

  useEffect(() => {
    if (!signedIn) {
      setShow(false);
      return;
    }
    if (window.self !== window.top) return; // hidden inside the Lovable editor preview
    const last = Number(localStorage.getItem(KEY) || 0);
    if (Date.now() - last < WAIT_DAYS * 86400000) return;
    const ios = isIOS() && !isStandalone();
    setIosNeedsInstall(ios);
    setInstallable(canInstall());
    const off = onInstallChange(() => setInstallable(canInstall()));
    let cancelled = false;
    const t = setTimeout(async () => {
      if (ios) {
        if (!cancelled) setShow(true);
        return;
      }
      if (!pushSupported() || Notification.permission === "denied") return;
      const sub = await getSubscription();
      if (!cancelled && !(sub && Notification.permission === "granted")) setShow(true);
    }, 4000);
    return () => {
      cancelled = true;
      clearTimeout(t);
      off();
    };
  }, [signedIn]);

  const dismiss = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setShow(false);
  };

  const enable = async () => {
    setBusy(true);
    try {
      await enablePush();
      toast.success("Alerts are on for this device");
      setShow(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (!show) return null;

  return (
    <div className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-md rounded-2xl border bg-background p-4 shadow-lg md:bottom-6">
      <button aria-label="Close" onClick={dismiss} className="absolute right-3 top-3 text-muted-foreground">
        <X className="h-4 w-4" />
      </button>
      <div className="flex gap-3 pr-6">
        <Bell className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-semibold">
            {iosNeedsInstall ? "Get Polka on your Home Screen" : "Turn on Polka alerts"}
          </p>
          <p className="text-xs text-muted-foreground">
            {iosNeedsInstall
              ? "Tap Share, then “Add to Home Screen”. Open Polka from there to get payout and market alerts."
              : "Know the moment you win, get paid, or a market is about to close."}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {!iosNeedsInstall && (
          <Btn3D variant="primary" className="h-10 flex-1" disabled={busy} onClick={enable}>
            {busy ? "Turning on…" : "Turn on alerts"}
          </Btn3D>
        )}
        {installable && !isStandalone() && (
          <Btn3D variant="surface" className="h-10 flex-1" onClick={() => promptInstall()}>
            Install app
          </Btn3D>
        )}
        {iosNeedsInstall && (
          <Btn3D variant="surface" className="h-10 flex-1" onClick={dismiss}>
            Got it
          </Btn3D>
        )}
      </div>
    </div>
  );
}
