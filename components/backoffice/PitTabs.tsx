import { SectionTabs } from "./SectionTabs";

const pages = [
  { href: "/dashboard", label: "Orders ledger" },
  { href: "/materials", label: "Materials" },
  { href: "/customers", label: "Customers" },
  { href: "/trucks", label: "Trucks" },
  { href: "/job-orders", label: "Job orders" },
] as const;

export function PitTabs({ active }: { active: (typeof pages)[number]["href"] }) {
  return <SectionTabs label="PIT #2 sections" items={pages.map((page) => ({ ...page, active: page.href === active }))} />;
}
