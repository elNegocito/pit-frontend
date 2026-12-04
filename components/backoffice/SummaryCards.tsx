import { card } from "@/lib/backoffice/ui";

export function SummaryCards({ label, items, columns }: {
  label: string;
  items: readonly (readonly [string, string | number])[];
  columns: "four" | "six";
}) {
  return (
    <section aria-label={label}>
      <dl className={`grid grid-cols-2 gap-3 ${columns === "six" ? "md:grid-cols-3 xl:grid-cols-6" : "sm:grid-cols-4"}`}>
        {items.map(([name, value], i) => (
          <div key={name} className={`${card} min-w-0 p-3 ${i === 0 ? "border-t-2 border-t-ctal-orange" : ""}`}>
            <dt className="text-sm text-zinc-600">{name}</dt>
            <dd className="mt-1 break-words text-xl font-semibold tracking-tight text-pine-950 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
