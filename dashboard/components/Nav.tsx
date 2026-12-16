"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "개요", en: "Overview" },
  { href: "/inspections", label: "점검", en: "Inspections" },
  { href: "/incidents", label: "장애", en: "Incidents" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="주 메뉴" className="nav">
      {ITEMS.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined} className="nav-link">
            <span>{i.label}</span>
            <small className="mono">{i.en}</small>
          </Link>
        );
      })}
    </nav>
  );
}
