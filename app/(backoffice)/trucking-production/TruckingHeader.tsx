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
    <header className="overflow-hidden rounded-xl border border-rule bg-white">
      <div className="border-l-4 border-ctal-orange bg-pine-900 px-5 py-4 text-white">
        <p className="text-xs font-semibold tracking-wide text-ctal-orange uppercase">Trucking</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-pine-200">{description}</p>
      </div>
      <div className="px-3">
        <SectionTabs label="Trucking sections" items={sections.map((item) => ({
          label: item.label,
          active: item.key === active,
          href: query ? `${item.href}?${query}` : item.href,
        }))} />
      </div>
    </header>
  );
}
