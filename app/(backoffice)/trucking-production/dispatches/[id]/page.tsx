import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProductionDispatch } from "@/lib/trucking-production/fields";
import { btn, card } from "@/lib/backoffice/ui";
import { DispatchForm } from "../../forms";
import { TruckingHeader } from "../../TruckingHeader";

export default async function EditDispatch({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (id !== "new" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const db = await createClient();
  const record = id === "new" ? null : await db.from("trucking_production_dispatches").select("id, name, default_load_goal, active").eq("id", id).maybeSingle<ProductionDispatch>();
  if (record?.error) throw new Error("Could not load this dispatch.");
  if (record && !record.data) notFound();
  const dispatch = record?.data ?? undefined;
  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
    <TruckingHeader active="dispatches" title={dispatch ? `Edit ${dispatch.name}` : "Add dispatch"} description="Set the catalog default. Existing workdays keep their own goal." />
    <Link className={btn} href="/trucking-production/dispatches">← Dispatches & goals</Link>
    <div className={`${card} max-w-3xl p-5`}><DispatchForm dispatch={dispatch} /></div>
  </main>;
}
