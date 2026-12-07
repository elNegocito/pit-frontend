import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProductionMaterial } from "@/lib/trucking-production/fields";
import { btn, card } from "@/lib/backoffice/ui";
import { MaterialForm } from "../../forms";
import { TruckingHeader } from "../../TruckingHeader";

export default async function EditMaterial({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (id !== "new" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const db = await createClient();
  const record = id === "new" ? null : await db.from("trucking_production_materials").select("id, name, default_rate_per_ton, active").eq("id", id).maybeSingle<ProductionMaterial>();
  if (record?.error) throw new Error("Could not load this material.");
  if (record && !record.data) notFound();
  const material = record?.data ?? undefined;
  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
    <TruckingHeader active="materials" title={material ? `Edit ${material.name}` : "Add material"} description="Set the catalog default. Existing workdays keep their own rate." />
    <Link className={btn} href="/trucking-production/materials">← Materials & rates</Link>
    <div className={`${card} max-w-3xl p-5`}><MaterialForm material={material} /></div>
  </main>;
}
