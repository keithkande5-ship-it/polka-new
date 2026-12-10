import { CommunityCard } from "./WhatsAppIcon";
import { referralLink } from "@/lib/site";
import { useEffect, useState, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  Copy,
  Gift,
  LogOut,
  Moon,
  Settings,
  Share2,
  User,
  Loader2,
  CheckCircle2,
  Smartphone,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { useStore } from "@/lib/store";
import { fmtKES, fmtDateTime } from "@/lib/markets";
import { cashierQuote, normalizePhone } from "@/lib/trading-rules";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { startDeposit, checkCashier, startWithdrawal } from "@/lib/cashier.functions";
import { Btn3D } from "./ui";
import { Avatar, AccountOnboarding } from "./AccountUI";
import { TradePanel } from "./TradePanel";
export function TradeSheet() {
  const { slip, closeSlip, slipDocked } = useStore();
  const mobile = useIsMobile();
  // On desktop market pages the ticket is docked in the right rail — no floating dialog.
  const show = !!slip && (mobile || !slipDocked);
  const body = slip && (
    <TradePanel marketId={slip.marketId} outcomeId={slip.outcomeId} onDone={closeSlip} />
  );
  return mobile ? (
    <Drawer open={show} onOpenChange={(o) => !o && closeSlip()} repositionInputs={false}>
      <DrawerContent className="max-h-[85dvh] overflow-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <DrawerTitle className="sr-only">Order Ticket</DrawerTitle>
        <DrawerDescription className="sr-only">Choose trade size and buy outcome</DrawerDescription>
        <div className="pt-4">{body}</div>
      </DrawerContent>
    </Drawer>
  ) : (
    <Dialog open={show} onOpenChange={(o) => !o && closeSlip()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-auto">
        <DialogTitle>Order Ticket</DialogTitle>
        <DialogDescription>Buy and hold until settlement</DialogDescription>
        {body}
      </DialogContent>
    </Dialog>
  );
}
export function ProfileDrawer() {
  const { profileOpen, setProfileOpen, user, theme, toggleTheme, logout } = useStore();
  const link = referralLink(user?.handle);
  return (
    <Sheet open={profileOpen} onOpenChange={setProfileOpen}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-sm">
        <SheetHeader className="border-b p-5">
          <div className="flex items-center gap-3">
            <Avatar handle={user?.handle ?? ""} preset={user?.avatar} />
            <div>
              <SheetTitle>{user?.displayName}</SheetTitle>
              <SheetDescription>@{user?.handle}</SheetDescription>
            </div>
          </div>
        </SheetHeader>
        <div className="space-y-5 p-5">
          <CommunityCard />
          <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Gift className="h-4 w-4" />
            Referrals · 10% commission
          </h3>
          <p className="text-xs text-muted-foreground">
            Referral preview · Earnings are not active.
          </p>
          <div className="flex items-center gap-2">
            <span className="num min-w-0 flex-1 truncate text-xs">{link}</span>
            <Btn3D
              aria-label="Copy invite link"
              title="Copy invite link"
              className="h-8 w-8"
              onClick={() => {
                navigator.clipboard?.writeText(link);
                toast("Invite link copied");
              }}
            >
              <Copy className="h-4 w-4" />
            </Btn3D>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/rewards"
              onClick={() => setProfileOpen(false)}
              className="btn-3d inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rewards font-semibold text-white [--bevel:color-mix(in_oklab,var(--rewards)_45%,black)]"
            >
              <Gift className="h-4 w-4" />
              Rewards
            </Link>
            <Btn3D
              variant="primary"
              className="h-10 w-full"
              onClick={() =>
                navigator.share
                  ? navigator.share({ title: "Join Polka", url: link }).catch(() => {})
                  : navigator.clipboard?.writeText(link)
              }
            >
              <Share2 className="h-4 w-4" />
              Invite friends
            </Btn3D>
          </div>
          <div className="space-y-2">
            <Link
              to="/profile"
              onClick={() => setProfileOpen(false)}
              className="flex gap-3 py-3 text-sm"
            >
              <User className="h-4 w-4" />
              Profile
            </Link>
            <Link
              to="/settings"
              onClick={() => setProfileOpen(false)}
              className="flex gap-3 py-3 text-sm"
            >
              <Settings className="h-4 w-4" />
              Settings
            </Link>
            <div className="flex items-center gap-3 py-3 text-sm">
              <Moon className="h-4 w-4" />
              <span className="flex-1">Dark mode</span>
              <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
            </div>
            <Btn3D className="h-10 w-full" variant="down-soft" onClick={logout}>
              <LogOut className="h-4 w-4" />
              Log out
            </Btn3D>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
export function Cashier() {
   const { cashier, closeCashier, balance, adjustBalance, pushNotif, user, cashierLog, recordCashierTx, positions, updateProfile } =
    useStore();

  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState(500);
  const [stage, setStage] = useState<"form" | "pending" | "done" | "failed">("form");
  const [failMsg, setFailMsg] = useState("");
  const [view, setView] = useState<"deposit" | "withdraw" | "history">("deposit");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (cashier.open) {
      setStage("form");
      const savedPhone = typeof window !== "undefined" ? localStorage.getItem("polka_safaricom_phone") : null;
      setPhone(savedPhone || user?.phone || "");
      setAmount(cashier.amount ?? 500);
      setView(cashier.tab === "withdraw" ? "withdraw" : "deposit");
    }
  }, [cashier.open, cashier.amount, user?.phone, cashier.tab]);

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    const valid = normalizePhone(val);
    if (valid) {
      if (typeof window !== "undefined") {
        localStorage.setItem("polka_safaricom_phone", valid);
      }
      updateProfile({ phone: valid });
    }
  };

  const deposit = view === "deposit";
  const q = cashierQuote(amount, deposit);
  const invalid =
    !Number.isInteger(amount) ||
    amount < 50 ||
    !normalizePhone(phone) ||
    (!deposit && (amount > balance || q.net <= 0));
  const submit = () => {
    if (invalid || stage !== "form") return;
    setStage("pending");
    const quoted = q;
    const fail = (msg: string) => {
      toast.error(msg);
      setFailMsg(msg);
      setStage("failed");
    };
      if (!deposit) {
      if (quoted.amount < 20) return fail("Minimum withdrawal is KES 20");
      startWithdrawal({
        data: {
          amount: quoted.amount,
          phone: (normalizePhone(phone) ?? phone).replace(/^\+/, ""),
        },
      })
        .then(({ autoDispatched }) => {
          adjustBalance(-quoted.amount);
          recordCashierTx({
            kind: "withdraw",
            amount: quoted.amount,
            at: Date.now(),
            receipt: autoDispatched ? "DISPATCHED" : "PENDING_REVIEW",
            status: autoDispatched ? "processing" : "pending",
          });
          pushNotif({
            kind: "mpesa",
            title: autoDispatched ? "Withdrawal sent" : "Withdrawal requested",
            body: autoDispatched
              ? `${fmtKES(quoted.net)} dispatched to your M-Pesa!`
              : `${fmtKES(quoted.net)} submitted for admin review`,
          });
          toast.success(
            autoDispatched
              ? "Payout dispatched to your M-Pesa!"
              : "Withdrawal submitted for admin review",
          );
          setStage("done");
        })
        .catch((err: Error) => fail(err.message || "Withdrawal failed, try again later"));
      return;
    }
    startDeposit({ data: { amount: quoted.amount, phone } })
      .then(({ id }) => {
        toast.info("Check your phone and enter your M-Pesa PIN");
        let tries = 0;
        const poll = async () => {
          tries++;
          try {
            const r = await checkCashier({ data: { id } });
            const s = (r.status ?? "").toLowerCase();
            if (s === "success" || s === "completed") {
              adjustBalance(quoted.net);
              recordCashierTx({ kind: "deposit", amount: quoted.net, at: Date.now(), receipt: r.receipt ?? "M-PESA", status: "completed" });
              pushNotif({ kind: "mpesa", title: "Deposit received", body: `${fmtKES(quoted.net)} added to your wallet` });
              setStage("done");
              timer.current = null;
              return;
            }
            if (["failed", "cancelled", "expired", "reversed"].includes(s)) {
              timer.current = null;
              return fail("M-Pesa payment was not completed");
            }
          } catch {
            /* keep polling */
          }
          if (tries >= 40) {
            timer.current = null;
            return fail("Still waiting for M-Pesa. Your balance will update once it confirms.");
          }
          timer.current = setTimeout(poll, 3000);
        };
        timer.current = setTimeout(poll, 4000);
      })
          .catch((e: unknown) =>
        fail(e instanceof Error ? e.message : "M-Pesa request failed, try again later"),
      );
  };

  return (
    <Sheet
      open={cashier.open}
      onOpenChange={(o) => {
        if (!o) {
          if (timer.current) clearTimeout(timer.current);
          closeCashier();
        }
      }}
    >
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-sm">
        <SheetHeader className="border-b p-5">
          <SheetTitle className="flex gap-2">
            <Smartphone className="h-5 w-5 text-mpesa" />
            M-Pesa Cashier
          </SheetTitle>
          <SheetDescription>M-Pesa deposits and withdrawals via PalPluss</SheetDescription>
          <p className="num text-sm">Balance {fmtKES(balance, 2)}</p>
        </SheetHeader>
      
      <div className="flex rounded-xl bg-secondary p-1 text-xs font-bold">
        <button
          onClick={() => setView("deposit")}
          className={cn(
            "flex-1 rounded-lg py-2 transition-all",
            view === "deposit"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Deposit (M-Pesa)
        </button>
        <button
          onClick={() => setView("withdraw")}
          className={cn(
            "flex-1 rounded-lg py-2 transition-all",
            view === "withdraw"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Withdraw
        </button>
        <button
          onClick={() => setView("history")}
          className={cn(
            "px-3 rounded-lg py-2 transition-all",
            view === "history"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          History
        </button>
      </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-3 gap-2">
            {(["deposit", "withdraw", "history"] as const).map((t) => (
              <Btn3D
                key={t}
                className="h-10 text-sm capitalize"
                variant={view === t ? "primary" : "surface"}
                disabled={stage === "pending"}
                onClick={() => setView(t)}
              >
                {t}
              </Btn3D>
            ))}
          </div>
          {view === "history" ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold">M-Pesa history</p>
              {cashierLog.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No M-Pesa transactions yet.
                </p>
              )}
                            {cashierLog.map((tx) => {
                const isWithdrawal = tx.kind === "withdraw";
                const isDone = tx.status === "completed";
                const isFailed = tx.status === "failed";
                const isProcessing = tx.status === "processing";
                return (
                  <div key={tx.id} className="rounded-lg bg-muted p-3 text-xs space-y-2">
                    <div className="flex items-center gap-3">
                      <Smartphone
                        className={cn(
                          "h-4 w-4 shrink-0",
                          tx.kind === "deposit" ? "text-up" : "text-chart-4",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="num font-semibold">{tx.receipt || "M-PESA"}</p>
                        <p className="text-muted-foreground">{fmtDateTime(tx.at)}</p>
                      </div>
                      <div className="text-right">
                        <p
                          className={cn(
                            "num font-bold",
                            tx.kind === "deposit" ? "text-up" : "text-down",
                          )}
                        >
                          {tx.kind === "deposit" ? "+" : "−"}
                          {fmtKES(tx.amount)}
                        </p>
                        <p className={cn("font-semibold capitalize", isDone ? "text-up" : isFailed ? "text-down" : "text-chart-4")}>
                          {tx.kind} · {isDone ? "Completed" : isFailed ? "Failed" : isProcessing ? "Dispatched" : "Pending review"}
                        </p>
                      </div>
                    </div>
                    {isWithdrawal && (
                      <div className="pt-1 border-t border-border/50">
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                          <span className={cn("font-semibold", !isFailed && "text-up")}>1. Requested</span>
                          <span className={cn("font-semibold", (isProcessing || isDone) && "text-up")}>
                            {tx.receipt === "PENDING_REVIEW" ? "2. Admin Review" : "2. Dispatched"}
                          </span>
                          <span className={cn("font-semibold", isDone ? "text-up" : isFailed ? "text-down" : "text-muted-foreground")}>
                            {isFailed ? "3. Rejected" : "3. Paid to M-Pesa"}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-background overflow-hidden flex">
                          <div className={cn("h-full", isFailed ? "w-full bg-down" : isDone ? "w-full bg-up" : isProcessing ? "w-2/3 bg-primary animate-pulse" : "w-1/3 bg-chart-4")} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              <p className="pt-3 text-xs font-semibold">Stake history</p>
              {positions.length === 0 && (
                <p className="py-4 text-center text-sm text-muted-foreground">No stakes yet.</p>
              )}
              {positions.slice(0, 50).map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-lg bg-muted p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.title}</p>
                    <p className="text-muted-foreground">{p.outcome} · {p.placed}</p>
                  </div>
                  <div className="text-right">
                    <p className="num font-bold">{fmtKES(p.stake)}</p>
                    <p className={cn("font-semibold", p.status === "won" ? "text-up" : p.status === "lost" ? "text-down" : "text-muted-foreground")}>
                      {p.status === "won" ? "Successful" : p.status === "lost" ? "Unsuccessful" : p.status === "voided" ? "Refunded" : "Open"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
               ) : stage === "form" ? (
            <>
              {/* Linked Safaricom Phone Input with inline Edit */}
              <div className="rounded-xl border border-border/70 bg-card p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Safaricom M-Pesa Number</span>
                  <span className="text-[10px] text-muted-foreground">Linked to Wallet</span>
                </div>
                <input
                  type="tel"
                  placeholder="0712345678 or 2547..."
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  className="input-field num w-full text-sm font-semibold"
                />
              </div>

              <label className="block text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span>{deposit ? "Deposit amount" : "Requested payout"} (KES)</span>

                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary"
                    title={
                      deposit
                        ? "Min KES 50. Deposits of KES 100 & above are 100% FREE! (Below KES 100 has a small KES 3 M-Pesa fee)."
                        : "Min KES 50. Zero Polka markup — exact Safaricom M-Pesa B2C fee applies."
                    }
                  >
                    <HelpCircle className="h-3 w-3" />
                    {deposit ? "Free at KES 100+" : "Min KES 50"}
                  </span>
                </div>
                <input
                  aria-label="Cashier amount"
                  className="input-field num mt-1 text-2xl font-bold"
                  inputMode="numeric"
                  value={amount || ""}
                  onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, "")))}
                />
              </label>

              {/* Informational Fee Badge */}
              <div className="rounded-lg bg-secondary/80 p-2.5 text-[11px] text-muted-foreground flex items-start gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  {deposit
                    ? "Min deposit: KES 50. Deposits of KES 100 & above are 100% FREE! (Below KES 100: KES 3 M-Pesa fee)."
                    : "Min withdrawal: KES 50. Polka charges KES 0 markup — exact Safaricom M-Pesa B2C network fee applies."}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[100, 250, 500, 1000].map((v) => (
                  <Btn3D className="num h-9 text-xs" key={v} onClick={() => setAmount(v)}>
                    {v.toLocaleString()}
                  </Btn3D>
                ))}
              </div>


              <dl className="space-y-2 border-y py-4 text-xs">
                <div className="flex justify-between">
                  <dt>{deposit ? "Wallet credit" : "Requested payout"}</dt>
                  <dd className="num">{fmtKES(amount)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>PalPluss processing</dt>
                  <dd className="num">{fmtKES(q.providerFee)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Polka handling</dt>
                  <dd className="num">{fmtKES(q.handlingFee)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Processing fee (total)</dt>
                  <dd className="num">{fmtKES(q.fee)}</dd>
                </div>
                <div className="flex justify-between border-t pt-2 font-semibold">
                  <dt>{deposit ? "STK prompt total" : "Net KES received"}</dt>
                  <dd className="num text-up">{fmtKES(deposit ? q.total : q.net)}</dd>
                </div>
              </dl>
              {!deposit && q.net <= 0 && (
                <p className="text-xs text-down">Requested payout must exceed processing fees.</p>
              )}
              <Btn3D
                variant="mpesa"
                disabled={invalid}
                className="h-12 w-full text-sm"
                onClick={submit}
              >
                {deposit ? `Pay with M-Pesa · ${fmtKES(q.total)}` : `Withdraw · ${fmtKES(q.net)}`}
              </Btn3D>
            </>
          ) : stage === "pending" ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <Loader2 className="h-10 w-10 animate-spin text-mpesa" />
              <p>{deposit ? "Enter your M-Pesa PIN on your phone…" : "Submitting withdrawal…"}</p>
              {deposit && <p className="text-xs text-muted-foreground">Status: waiting for M-Pesa confirmation</p>}
            </div>
          ) : stage === "failed" ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="text-lg font-bold text-down">{deposit ? "Deposit unsuccessful" : "Withdrawal unsuccessful"}</p>
              <p className="text-sm text-muted-foreground">{failMsg}</p>
              <Btn3D onClick={() => setStage("form")} className="h-10 px-5" variant="primary">
                Try again
              </Btn3D>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-12">
              <CheckCircle2 className="h-10 w-10 text-up" />
              <p className="font-bold">{deposit ? `Deposit completed · ${fmtKES(q.net)} credited` : "Withdrawal requested · pending approval"}</p>
              <p className="num text-sm">Balance {fmtKES(balance, 2)}</p>
              <Btn3D onClick={closeCashier} className="h-10 px-5">
                Done
              </Btn3D>
            </div>
          )}
        </div>
         </SheetContent>
    </Sheet>
  );
}

/** Quick number drawer and deposit slide-up with 24-hour scroll frequency cap */
export function Onboarding() {
  const { onboarding, setOnboarding, user, updateProfile, openCashier, balance } = useStore();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [presetAmount, setPresetAmount] = useState(100);

  // Triggered via explicit onboarding state
  useEffect(() => {
    if (onboarding) {
      setOpen(true);
    }
  }, [onboarding]);

   // Prompt logged-in users who have balance < KES 50 or have no phone saved in DB
  useEffect(() => {
    if (typeof window === "undefined" || !user) return;
    const hasPhone = Boolean(user.phone || localStorage.getItem("polka_safaricom_phone"));
      const isUnfunded = balance < 50;

    if (hasPhone && !isUnfunded) return;

    const lastDismissed = localStorage.getItem("polka_daily_phone_prompt");
    const now = Date.now();
    if (lastDismissed && now - Number(lastDismissed) < 12 * 60 * 60 * 1000) {
      return;
    }

    const timer = setTimeout(() => {
      setOpen(true);
    }, 2500);

    return () => clearTimeout(timer);
  }, [user?.phone, balance]);



  const handleDismiss = () => {
    setOpen(false);
    setOnboarding(null);
    if (typeof window !== "undefined") {
      localStorage.setItem("polka_daily_phone_prompt", Date.now().toString());
    }
  };

  const handleSaveAndDeposit = () => {
    const valid = normalizePhone(phone);
    if (!valid) {
      toast.error("Enter a valid Safaricom number (e.g. 0712345678)");
      return;
    }
    if (typeof window !== "undefined") {
      localStorage.setItem("polka_safaricom_phone", valid);
    }
    updateProfile({ phone: valid });
    toast.success("M-Pesa number linked successfully!");
    handleDismiss();
    openCashier("deposit", presetAmount);
  };

  return (
    <Drawer open={open} onOpenChange={(o) => (!o ? handleDismiss() : setOpen(true))}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md space-y-4 px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-mpesa/15 p-2 text-mpesa">
              <Smartphone className="h-6 w-6" />
            </div>
            <div>
              <DrawerTitle className="text-base font-bold">Link Safaricom M-Pesa</DrawerTitle>
              <DrawerDescription className="text-xs">
                Save your number once for instant deposits and zero-delay payouts.
              </DrawerDescription>
            </div>
          </div>

          <label className="block text-xs font-semibold text-foreground">
            M-Pesa Number
            <input
              aria-label="Safaricom M-Pesa number"
              className="input-field num mt-1 w-full"
              type="tel"
              placeholder="07… or +254 7…"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span>Quick Deposit Preset</span>
              <span className="text-primary">{presetAmount >= 100 ? "100% Free" : "KES 3 Fee"}</span>
            </div>
                                <div className="grid grid-cols-4 gap-2">
              {[100, 250, 500, 1000].map((v) => (
                <Btn3D
                  key={v}
                  className={cn("num h-9 text-xs", presetAmount === v && "border-primary bg-primary/10")}
                  variant={presetAmount === v ? "primary" : "surface"}
                  onClick={() => setPresetAmount(v)}
                >
                  KES {v}
                </Btn3D>
              ))}
            </div>


          </div>

          <div className="space-y-2 pt-2">
            <Btn3D
              variant="mpesa"
              disabled={!normalizePhone(phone)}
              className="h-12 w-full text-sm font-bold"
              onClick={handleSaveAndDeposit}
            >
              Save & Deposit KES {presetAmount.toLocaleString()}
            </Btn3D>
            <button
              onClick={handleDismiss}
              className="w-full py-2 text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Remind me tomorrow
            </button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}


