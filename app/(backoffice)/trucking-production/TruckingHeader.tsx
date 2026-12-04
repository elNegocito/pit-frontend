import { SectionTabs } from "@/components/backoffice/SectionTabs";

const sections = [
  { key: "production", label: "Production", href: "/trucking-production" },
  { key: "productivity", label: "Driver productivity", href: "/trucking-production/productivity" },
  { key: "customers", label: "Customers & rates", href: "/trucking-production/customers" },
] as const;

export function TruckingHeader({ active, title, description, query }: {
  active: (typeof sections)[number]["key"];
  title: string;
  description: string;
  query?: string;
}) {
  return (
    <header className="space-y-3">
      <div>
        <p className="text-xs font-semibold tracking-wide text-pine-700 uppercase">Trucking</p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-600">{description}</p>
      </div>
      <SectionTabs label="Trucking sections" items={sections.map((item) => ({
        label: item.label,
        active: item.key === active,
        href: query ? `${item.href}?${query}` : item.href,
      }))} />
    </header>
  );
}
