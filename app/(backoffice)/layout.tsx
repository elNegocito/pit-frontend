import { BackofficeNav } from "@/components/backoffice/BackofficeNav";
import { requireAdmin } from "@/lib/auth";

export default async function BackofficeLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper font-sans text-zinc-900 print:bg-white">
      <BackofficeNav />
      {children}
    </div>
  );
}
