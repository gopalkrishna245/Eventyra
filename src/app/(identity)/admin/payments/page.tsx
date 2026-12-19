import { CsrfField } from "@/components/csrf-field";
import Link from "next/link";
import { requireAdmin } from "@/server/access";
import { database } from "@/server/db";
import { formatINR } from "@/lib/payment";
import { Heading, Notice, Field, buttonClass, inputClass } from "../../fields";
import { adminRefund } from "@/app/payment-actions";
import { z } from "zod";

export default async function Payments({ searchParams }: { searchParams: Promise<{ after?: string; status?: string; q?: string; filter?: string }> }) {
  await requireAdmin();
  const { after, status, q, filter } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const selected = z.enum(["ALL", "CREATING", "OPEN", "PAID", "REVIEW", "REFUND_PENDING", "REFUND_FAILED"]).safeParse(filter).data ?? "ALL";
  const cursor = z.uuid().safeParse(after).data;
  const db = database();
  const orders = await db.paymentOrder.findMany({ where: { ...(cursor && { id: { gt: cursor } }),
      ...(selected === "ALL" ? {} : selected === "REFUND_PENDING" || selected === "REFUND_FAILED" ?
        { payments: { some: { refund: { status: selected === "REFUND_PENDING" ? "PENDING" : "FAILED" } } } } : { status: selected }),
      ...(query && { OR: [{ receipt: { contains: query, mode: "insensitive" } }, { providerOrderId: { contains: query, mode: "insensitive" } },
        { payments: { some: { providerPaymentId: { contains: query, mode: "insensitive" } } } }] }),
    },
    orderBy: { id: "asc" }, take: 26, include: { booking: { select: { id: true, reference: true, status: true, event: { select: { title: true } } } },
      payments: { include: { refund: true }, orderBy: { createdAt: "desc" } } } });
  const [unresolved, failed] = await Promise.all([db.webhookReceipt.count({ where: { state: "REVIEW" } }), db.refund.count({ where: { status: "FAILED" } })]);
  return <><Heading>Test payments and refunds</Heading><Link href="/admin">Administration</Link>
    <Notice status={status} /><p>Webhook cases requiring review: {unresolved} · Failed refunds: {failed}</p>
    <form className="flex flex-wrap items-end gap-3">
      <Field label="Find order or payment" name="q" defaultValue={query} maxLength={100} />
      <label className="grid gap-2 text-sm">Ledger status<select name="filter" className={inputClass} defaultValue={selected}>
        {["ALL", "CREATING", "OPEN", "PAID", "REVIEW", "REFUND_PENDING", "REFUND_FAILED"].map((item) => <option key={item} value={item}>{item.replace("_", " ").toLowerCase()}</option>)}
      </select></label><button className={buttonClass}>Search ledger</button>
    </form>
    {!orders.length && <p>No test orders.</p>}
    {orders.slice(0, 25).map((order) => <article key={order.id} className="space-y-3 border-t border-border py-4">
      <h2 className="font-semibold"><Link href={"/admin/bookings/" + order.booking.id}>{order.booking.event.title} · {formatINR(order.amountPaise)}</Link></h2>
      <p className="break-all text-sm">{order.booking.reference} · {order.booking.status} · {order.status}</p>
      {order.errorCode && <p role="status">Review: {order.errorCode}</p>}
      {order.payments.map((payment) => <section key={payment.id} className="grid gap-2 rounded-xl border border-border p-3">
        <p className="break-all">{payment.providerPaymentId} · {payment.status} · {payment.currency} {payment.amountPaise / 100}</p>
        {payment.reviewReason && <p>Review: {payment.reviewReason}</p>}
        {payment.refund ? <p>Refund {payment.refund.status} · {formatINR(payment.refund.amountPaise)} {payment.refund.errorCode}</p> :
          payment.status === "CAPTURED" && payment.currency === "INR" && <form action={adminRefund} className="grid gap-2"><CsrfField />
            <input type="hidden" name="id" value={payment.id} />
            <Field label="Refund reason" name="reason" required minLength={3} maxLength={500} />
            <button className={buttonClass}>Queue full test refund</button>
          </form>}
      </section>)}
    </article>)}
    {orders.length > 25 && <Link href={"?" + new URLSearchParams({ q: query, filter: selected, after: orders[24].id })}>Next page</Link>}
  </>;
}
