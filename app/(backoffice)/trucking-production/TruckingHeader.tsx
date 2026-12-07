import { AsgLogo } from "@/components/backoffice/AsgLogo";
import { SectionTabs } from "@/components/backoffice/SectionTabs";

const sections = [
  { key: "production", label: "Production", href: "/trucking-production" },
  { key: "productivity", label: "Driver productivity", href: "/trucking-production/productivity" },
  { key: "customers", label: "Customers & rates", href: "/trucking-production/customers" },
  { key: "materials", label: "Materials & rates", href: "/trucking-production/materials" },
  { key: "dispatches", label: "Dispatches & goals", href: "/trucking-production/dispatches" },
] as const;

export function TruckingHeader({ active, title, description, query }: {
  active: (typeof sections)[number]["key"];
  title: string;
  description: string;
  query?: string;
}) {
  return (
    <header className="overflow-hidden rounded-xl border border-rule bg-white">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-l-4 border-ctal-orange bg-pine-900 px-5 py-4 text-white print:bg-white print:text-zinc-900">
        <AsgLogo />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-ctal-orange uppercase">Trucking</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 max-w-3xl text-sm text-pine-200 print:text-zinc-600">{description}</p>
        </div>
      </div>
      <div className="px-3 print:hidden">
        <SectionTabs label="Trucking sections" items={sections.map((item) => ({
          label: item.label,
          active: item.key === active,
          href: query ? `${item.href}?${query}` : item.href,
        }))} />
      </div>
    </header>
  );
}
