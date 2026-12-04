import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { catalogs, uuid, type Asset, type Catalog } from "@/lib/roll-off/types";
import { btn, card } from "@/lib/backoffice/ui";
import { AssetForm } from "../../../forms";

export default async function RollOffAssetPage({ params }: PageProps<"/roll-off/catalogs/[kind]/[id]">) {
  await requireAdmin();
  const { id, kind: requestedKind } = await params;
  const kind = (Object.keys(catalogs) as Catalog[]).find((key) => key === requestedKind);
  if (!kind || (id !== "new" && !uuid.test(id))) notFound();
  const config = catalogs[kind];
  const db = await createClient();
  const record = id === "new" ? null : await db.from(config.table).select("*").eq("id", id).maybeSingle<Asset>();
  if (record?.error) throw new Error("Could not load this catalog entry.");
  if (record && !record.data) notFound();
  const asset = record?.data ?? undefined;
  const title = asset ? `Edit ${asset[config.key]}` : `Add ${config.name.replace(" #", "").toLowerCase()}`;

  return (
    <>
      <Link className={btn} href={`/roll-off/catalogs?catalog=${kind}`}>← {config.label}</Link>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <div className={`${card} max-w-4xl p-5`}><AssetForm kind={kind} asset={asset} /></div>
    </>
  );
}
