"use client";

import { usePathname } from "next/navigation";
import { SectionTabs } from "@/components/backoffice/SectionTabs";

const tabs = [
  { href: "/roll-off/overview", label: "Overview" },
  { href: "/roll-off", label: "Dispatch board" },
  { href: "/roll-off/orders/new", label: "New order" },
  { href: "/roll-off/catalogs", label: "Inventory and catalogs" },
];

export function RollOffTabs() {
  const path = usePathname();
  const current = path.startsWith("/roll-off/catalogs/") ? "/roll-off/catalogs"
    : path.startsWith("/roll-off/orders/") && path !== "/roll-off/orders/new" ? "/roll-off"
    : path;
  return (
    <div className="overflow-hidden rounded-xl border border-rule bg-white print:hidden">
      <div className="bg-pine-900 px-4 py-3 font-semibold text-white">Roll-Off</div>
      <div className="px-3">
        <SectionTabs label="Roll-off sections" items={tabs.map((tab) => ({ ...tab, active: current === tab.href }))} />
      </div>
    </div>
  );
}
