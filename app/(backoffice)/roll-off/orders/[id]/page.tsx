import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { uuid, type DispatchOrder } from "@/lib/roll-off/types";
import { btn, btnPrimary, card } from "@/lib/backoffice/ui";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function OrderSection({ title, items }: { title: string; items: [string, ReactNode][] }) {
  return (
    <section className={`${card} p-4`}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-zinc-600">{label}</dt>
            <dd className="wrap-break-word text-sm font-medium">{value === "" || value == null ? "—" : value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function RollOffOrderPage({ params, searchParams }: PageProps<"/roll-off/orders/[id]">) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!uuid.test(id)) notFound();
  const db = await createClient();
  const { data: order, error } = await db.from("roll_off_dispatch").select("*").eq("id", id).maybeSingle<DispatchOrder>();
  if (error) throw new Error("Could not load this work order.");
  if (!order) notFound();

  return (
    <>
      <Link className={btn} href="/roll-off">← Dispatch board</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Work order {order.order_number}</h1>
          <p className="mt-1 text-sm text-zinc-600">{order.customer} · {order.service} · {order.tracking_status}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={btn} href={`/roll-off/orders/${id}/ticket`}>Printable ticket</Link>
          <Link className={btnPrimary} href={`/roll-off/orders/${id}/edit`}>Edit work order</Link>
        </div>
      </header>
      {sp.saved === "1" && <p role="status" className="text-sm text-green-800">Work order saved.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <OrderSection title="Customer and job site" items={[
          ["Customer", order.customer], ["Phone", order.phone], ["Address", order.address],
          ["Reference / PO", order.reference], ["Charge", order.charge == null ? null : currency.format(order.charge)],
        ]} />
        <OrderSection title="Dispatch and assignment" items={[
          ["Order date", order.order_date], ["Scheduled", order.scheduled_date], ["Truck", order.truck_number],
          ["Driver", order.driver_name], ["Dispatch status", order.dispatch_status], ["Driver instructions", order.instructions],
        ]} />
        <OrderSection title="Container and rental" items={[
          ["Container", order.container_number], ["Size", order.size_yards + " yd³"], ["Delivered", order.delivered_on],
          ["Contracted days", order.rental_days], ["Pickup due", order.due_on], ["Picked up", order.picked_up_on],
          ["Days elapsed", order.elapsed_days == null ? null : String(order.elapsed_days)],
        ]} />
        <OrderSection title="Internal notes" items={[["Notes", order.notes]]} />
      </div>
    </>
  );
}
