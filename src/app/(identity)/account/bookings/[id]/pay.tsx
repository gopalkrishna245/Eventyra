"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "../../../fields";

type Callback = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Options = { key: string; order_id: string; amount: number; currency: string; name: string; description: string;
  handler: (result: Callback) => void; modal: { ondismiss: () => void } };
type Checkout = new (options: Options) => { open(): void; on(event: "payment.failed", callback: () => void): void };

let loading: Promise<void> | undefined;
function loadCheckout() {
  const win = window as Window & { Razorpay?: Checkout };
  if (win.Razorpay) return Promise.resolve();
  return loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => win.Razorpay ? resolve() : reject(new Error("Checkout unavailable"));
    script.onerror = () => { script.remove(); loading = undefined; reject(new Error("Checkout unavailable")); };
    document.head.append(script);
  });
}

export function Pay({ id, expiresAt }: { id: string; expiresAt: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function start() {
    setBusy(true);
    setNotice("");
    let opened = false;
    try {
      if (Date.parse(expiresAt) <= Date.now()) { setNotice("This reservation has expired."); router.refresh(); return; }
      const csrf = await fetch("/api/v1/csrf", { cache: "no-store" });
      if (!csrf.ok) throw new Error("Session expired");
      const { token } = await csrf.json();
      const response = await fetch("/api/v1/bookings/" + id + "/order", { method: "POST", headers: { "x-eventora-csrf": token } });
      if (response.status === 202) { setNotice("Order is being reconciled. Refresh and try again shortly."); return; }
      if (!response.ok) throw new Error("Order unavailable");
      const data = await response.json();
      if (!/^rzp_test_/.test(data.key)) throw new Error("Checkout requires test mode");
      await loadCheckout();
      const win = window as Window & { Razorpay?: Checkout };
      if (!win.Razorpay) throw new Error("Checkout unavailable");
      const checkout = new win.Razorpay({
        key: data.key, order_id: data.orderId, amount: data.amount, currency: data.currency,
        name: "Eventyra · TEST MODE", description: "Test ticket booking",
        handler: async (result) => {
          try {
            const verified = await fetch("/api/v1/bookings/" + id + "/verify", {
              method: "POST", headers: { "Content-Type": "application/json", "x-eventora-csrf": token }, body: JSON.stringify(result),
            });
            setNotice(verified.status === 200 ? "Payment verified." : "Payment is awaiting server verification.");
          } catch { setNotice("Verification is pending. Refresh your booking after reconciliation."); }
          finally { setBusy(false); router.refresh(); }
        },
        modal: { ondismiss: () => { setBusy(false); setNotice("Checkout closed. Your reservation remains valid until its deadline."); } },
      });
      checkout.on("payment.failed", () => { setBusy(false); setNotice("Payment failed. Retry while your reservation is valid."); });
      checkout.open();
      opened = true;
      return;
    } catch { setNotice("Test checkout is temporarily unavailable."); }
    finally { if (!opened) setBusy(false); }
  }
  // Browser callbacks update feedback only. The server-rendered booking controls ticket visibility.
  return <div className="grid gap-3 rounded-xl border border-border p-4">
    <p className="text-sm font-semibold text-primary">Razorpay TEST MODE</p>
    <p className="text-sm">Use only test payment details. Refresh booking status after payment.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" className={buttonClass} disabled={busy} onClick={start}>Pay in TEST mode</button>
      <button type="button" className="underline" onClick={() => router.refresh()}>Refresh status</button>
    </div>
    {notice && <p role="status">{notice}</p>}
  </div>;
}
