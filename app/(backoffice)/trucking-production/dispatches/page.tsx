import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProductionDispatch } from "@/lib/trucking-production/fields";
import { btnPrimary, card, textLink } from "@/lib/backoffice/ui";
import { TruckingHeader } from "../TruckingHeader";

export default async function DispatchesPage() {
  await requireAdmin();
  const db = await createClient();
  const { data, error } = await db.from("trucking_production_dispatches").select("id, name, default_load_goal, active").order("name").returns<ProductionDispatch[]>();
  return <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
    <TruckingHeader active="dispatches" title="Dispatches & goals" description="Set default daily load goals. New workdays copy these goals; existing workdays keep their saved goals." />
    {error ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load dispatches.</p> : <>
      <Link className={btnPrimary} href="/trucking-production/dispatches/new">Add dispatch</Link>
      <section className={`${card} divide-y divide-rule`}><h2 className="px-4 py-3 font-semibold">Dispatch catalog</h2>
        {!data?.length && <p className="p-4 text-sm text-zinc-600">No dispatches yet.</p>}
        {data?.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div><p className="font-medium">{item.name}</p><p className="text-sm text-zinc-600">{item.default_load_goal} loads/day · {item.active ? "Active" : "Inactive"}</p></div>
          <Link className={textLink} href={`/trucking-production/dispatches/${item.id}`}>Edit dispatch</Link>
        </div>)}
      </section>
    </>}
  </main>;
}
