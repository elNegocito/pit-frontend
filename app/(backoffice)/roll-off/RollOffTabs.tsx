"use client";

import { usePathname } from "next/navigation";
import { SectionTabs } from "@/components/backoffice/SectionTabs";

const tabs = [
  { href: "/roll-off", label: "Dispatch board" },
  { href: "/roll-off/orders/new", label: "New order" },
  { href: "/roll-off/catalogs", label: "Inventory and catalogs" },
];

export function RollOffTabs() {
  const path = usePathname();
  return (
    <div className="print:hidden">
      <SectionTabs label="Roll-off sections" items={tabs.map((tab) => ({ ...tab, active: path === tab.href }))} />
    </div>
  );
}
