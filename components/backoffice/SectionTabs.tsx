import Link from "next/link";
import { sectionTab, sectionTabs } from "@/lib/backoffice/ui";

export function SectionTabs({ label, items }: {
  label: string;
  items: readonly { href: string; label: string; active?: boolean }[];
}) {
  return (
    <nav aria-label={label} className={sectionTabs}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={item.active ? "page" : undefined} className={sectionTab(item.active === true)}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
