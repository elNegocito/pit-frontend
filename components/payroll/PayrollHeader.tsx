import { AsgLogo } from "@/components/backoffice/AsgLogo";
import { SectionTabs } from "@/components/backoffice/SectionTabs";
import type { Role } from "@/lib/types";

const pages = [
  { href: "/payroll", label: "Pay sheets" },
  { href: "/payroll/new", label: "New pay sheet" },
  { href: "/payroll/drivers", label: "Drivers" },
] as const;

export function PayrollHeader({ title, subtitle, role, active = "/payroll" }: {
  title: string;
  subtitle?: string;
  role: Role;
  active?: (typeof pages)[number]["href"];
}) {
  return (
    <header className="mx-auto mb-4 w-full max-w-6xl space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border border-rule border-l-4 border-l-ctal-orange bg-white px-4 py-3">
        <AsgLogo />
        <div>
          <p className="text-xs font-semibold tracking-wide text-pine-700 uppercase">Payroll</p>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-zinc-600">{subtitle ?? "ASG Operations — Driver payroll"}</p>
        </div>
      </div>
      {role === "admin" && <div className="print:hidden"><SectionTabs label="Payroll sections" items={pages.map((page) => ({ ...page, active: page.href === active }))} /></div>}
    </header>
  );
}
