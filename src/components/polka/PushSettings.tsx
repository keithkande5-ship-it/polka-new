import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Btn3D } from "@/components/polka/ui";
import { pushSupported, isStandalone, isIOS, getSubscription, enablePush, disablePush } from "@/lib/push-client";
import { canInstall, onInstallChange, promptInstall } from "@/lib/pwa";

export function PushSettings() {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installable, setInstallable] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setSupported(pushSupported());
    setStandalone(isStandalone());
    setIos(isIOS());
    getSubscription().then((s) => setOn(!!s && Notification.permission === "granted"));
    setInstallable(canInstall());
    return onInstallChange(() => setInstallable(canInstall()));
  }, []);

  const toggle = async (v: boolean) => {
    setBusy(true);
    try {
      if (v) {
        await enablePush();
        setOn(true);
        toast.success("Alerts are on for this device");
      } else {
        await disablePush();
        setOn(false);
        toast("Alerts turned off for this device");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const iosNeedsInstall = ios && !standalone;

  return (
    <div className="space-y-3 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-4 text-sm">
        <div>
          <p className="font-semibold">Push alerts on this device</p>
          <p className="text-xs text-muted-foreground">Payouts, market results and markets closing soon.</p>
        </div>
        <Switch
          aria-label="Push alerts on this device"
          checked={on}
          disabled={busy || !supported || iosNeedsInstall}
          onCheckedChange={toggle}
        />
      </div>
      {iosNeedsInstall && (
        <p className="text-xs text-muted-foreground">
          On iPhone, add Polka to your Home Screen first: tap Share, then “Add to Home Screen”. Open Polka from
          there to turn on alerts.
        </p>
      )}
      {!supported && !ios && (
        <p className="text-xs text-muted-foreground">This browser doesn't support push alerts.</p>
      )}
      {installable && !standalone && (
        <Btn3D variant="primary" className="h-10 px-4" onClick={() => promptInstall()}>
          Install Polka app
        </Btn3D>
      )}
    </div>
  );
}
