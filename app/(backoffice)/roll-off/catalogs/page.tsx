import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listAssets } from "@/lib/roll-off/queries";
import { catalogs, type Catalog } from "@/lib/roll-off/types";
import { AssetForm } from "../forms";
import { SectionTabs } from "@/components/backoffice/SectionTabs";
import { card, textLink } from "@/lib/backoffice/ui";

export default async function RollOffCatalogPage({ searchParams }: PageProps<"/roll-off/catalogs">) {
  await requireAdmin();
  const { catalog } = await searchParams;
  const kind = (Object.keys(catalogs) as Catalog[]).find((item) => item === catalog) ?? "containers";
  const config = catalogs[kind];
  const db = await createClient();
  const assets = await listAssets(db, kind);

  return (
    <>
      <h1 className="text-2xl font-semibold">Roll-off inventory and catalogs</h1>
      <SectionTabs label="Catalogs" items={Object.entries(catalogs).map(([key, item]) => ({
        href: `?catalog=${key}`, label: item.label, active: key === kind,
      }))} />
      <details className={`${card} p-4`} key={kind}>
        <summary className="cursor-pointer font-semibold text-pine-700">Add {config.name.replace(" #", "").toLowerCase()}</summary>
        <AssetForm kind={kind} />
      </details>
      {!assets.length && <p className={`${card} p-4 text-sm`}>No {config.label.toLowerCase()} registered yet.</p>}
      {assets.map((asset) => (
        <details key={asset.id} className={`${card} p-4`}>
          <summary className="cursor-pointer text-sm">
            <strong>{asset[config.key]}</strong> · {asset.availability ?? (asset.active ? "Active" : "Inactive")}
            {asset.size_yards && ` · ${asset.size_yards} yd³`}
            {(asset.current_location || asset[config.detail]) && ` · ${asset.current_location || asset[config.detail]}`}
            {asset.expected_available_on && ` · Expected back ${asset.expected_available_on}`}
            {asset.last_return_on && ` · Last return ${asset.last_return_on}`}
          </summary>
          {asset.order_id && <p className="mt-2 text-sm">Linked order: <Link href={`/roll-off/orders/${asset.order_id}`} className={textLink}>{asset.order_number}</Link></p>}
          <AssetForm kind={kind} asset={asset} />
        </details>
      ))}
    </>
  );
}
