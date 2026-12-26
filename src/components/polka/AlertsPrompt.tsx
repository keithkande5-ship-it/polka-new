import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { Btn3D } from "@/components/polka/ui";
import { pushSupported, isStandalone, isIOS, getSubscription, enablePush } from "@/lib/push-client";
import { canInstall, onInstallChange, promptInstall } from "@/lib/pwa";

const KEY = "polka-alerts-prompt-dismissed";
const COOLDOWN_MS = 24 * 60 * 60 * 1000; // Wait 24h after user taps Later/Close
export const OPEN_ALERTS_EVENT = "polka:open-alerts-prompt";

/** Call after a high-intent action (trade placed, deposit started) to show the opt-in card immediately. */
export function triggerAlertsPrompt() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_ALERTS_EVENT));
  }
}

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
    if (window.self !== window.top) return; // hidden inside preview iframe

    const ios = isIOS() && !isStandalone();
    setIosNeedsInstall(ios);
    setInstallable(canInstall());
    const off = onInstallChange(() => setInstallable(canInstall()));

    let cancelled = false;
    const maybeShow = async (ignoreCooldown = false) => {
      if (!ios && (!pushSupported() || Notification.permission === "denied")) return;
      if (!ios && Notification.permission === "granted") {
        const sub = await getSubscription();
        if (sub) return;
      }
      if (!ignoreCooldown) {
        const last = Number(localStorage.getItem(KEY) || "0");
        if (last && Date.now() - last < COOLDOWN_MS) return;
      }
      if (!cancelled) setShow(true);
    };

    const t = setTimeout(() => {
      void maybeShow(false);
    }, 4000);

    const onManualOpen = () => {
      void maybeShow(true);
    };
    window.addEventListener(OPEN_ALERTS_EVENT, onManualOpen);

    return () => {
      cancelled = true;
      clearTimeout(t);
      window.removeEventListener(OPEN_ALERTS_EVENT, onManualOpen);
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
      localStorage.removeItem(KEY);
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
            {iosNeedsInstall ? "Get Polka on your Home Screen" : "Never miss a payout or result"}
          </p>
          <p className="text-xs text-muted-foreground">
            {iosNeedsInstall
              ? "Tap Share, then “Add to Home Screen”. Open Polka from there for instant M-Pesa and market alerts."
              : "Get personalized alerts for M-Pesa deposits, withdrawals, closing-soon markets, and wins."}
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
        <Btn3D variant="surface" className="h-10" onClick={dismiss}>
          {iosNeedsInstall ? "Got it" : "Later"}
        </Btn3D>
      </div>
    </div>
  );
}
