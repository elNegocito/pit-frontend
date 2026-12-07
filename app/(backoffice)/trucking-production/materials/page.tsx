import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProductionMaterial } from "@/lib/trucking-production/fields";
import { btnPrimary, card, textLink } from "@/lib/backoffice/ui";
import { TruckingHeader } from "../TruckingHeader";

export default async function MaterialsPage() {
  await requireAdmin();
  const db = await createClient();
  const { data, error } = await db.from("trucking_production_materials").select("id, name, default_rate_per_ton, active").order("name").returns<ProductionMaterial[]>();
  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
    <TruckingHeader active="materials" title="Materials & rates" description="Set default prices. New workdays copy these prices; existing workdays keep their saved rates." />
    {error ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load materials.</p> : <>
      <Link className={btnPrimary} href="/trucking-production/materials/new">Add material</Link>
      <section className={`${card} divide-y divide-rule`}><h2 className="px-4 py-3 font-semibold">Material catalog</h2>
        {!data?.length && <p className="p-4 text-sm text-zinc-600">No materials yet.</p>}
        {data?.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div><p className="font-medium">{item.name}</p><p className="text-sm text-zinc-600">${item.default_rate_per_ton} / ton · {item.active ? "Active" : "Inactive"}</p></div>
          <Link className={textLink} href={`/trucking-production/materials/${item.id}`}>Edit material</Link>
        </div>)}
      </section>
    </>}
  </main>;
}
