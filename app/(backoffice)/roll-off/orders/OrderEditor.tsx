import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { listAssets } from "@/lib/roll-off/queries";
import type { DispatchOrder } from "@/lib/roll-off/types";
import { OrderForm } from "../forms";
import { btn } from "@/lib/backoffice/ui";

export async function OrderEditor({ id }: { id: string }) {
  await requireAdmin();
  const isNew = id === "new";
  const db = await createClient();
  const [record, containers, trucks, drivers] = await Promise.all([
    isNew ? null : db.from("roll_off_dispatch").select("*").eq("id", id).maybeSingle<DispatchOrder>(),
    listAssets(db, "containers", true),
    listAssets(db, "trucks", true),
    listAssets(db, "drivers", true),
  ]);
  if (record?.error) throw new Error("Could not load this work order.");
  const order = record?.data ?? undefined;
  if (!isNew && !order) notFound();

  return (
    <>
      <header className="flex flex-wrap justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">{order ? `Edit work order ${order.order_number}` : "New roll-off work order"}</h1>
          {order && <p className="text-sm text-zinc-600">{order.tracking_status} · Pickup due {order.due_on ?? "—"} · Days elapsed {order.elapsed_days ?? "—"}</p>}
        </div>
        {order && <Link href={`/roll-off/orders/${id}/ticket`} className={`${btn} self-start`}>Printable ticket</Link>}
      </header>
      <Link className={btn} href={order ? `/roll-off/orders/${id}` : "/roll-off"}>{order ? "← Work order" : "← Dispatch board"}</Link>
      <OrderForm key={JSON.stringify(order ?? id)} order={order} assets={{ containers, trucks, drivers }} today={todayInPit()} />
    </>
  );
}
