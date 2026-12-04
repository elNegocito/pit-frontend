import { RollOffTabs } from "./RollOffTabs";

export default function RollOffLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="w-full flex-1 px-4 py-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-7xl space-y-5">
        <RollOffTabs />
        {children}
      </div>
    </main>
  );
}
