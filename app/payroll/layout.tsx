import { BackofficeNav } from "@/components/backoffice/BackofficeNav";
import { requirePayroll } from "@/lib/auth";

export default async function PayrollLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requirePayroll();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper font-sans text-zinc-900 print:bg-white">
      <BackofficeNav payrollOnly={role === "payroll"} />
      {children}
    </div>
  );
}
