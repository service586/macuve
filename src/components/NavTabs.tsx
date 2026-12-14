"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Onglets d'un espace (admin, livreur) : l'onglet de la page ouverte est mis en avant.
export function NavTabs({ links, root }: { links: readonly { href: string; label: string }[]; root: string }) {
  const pathname = usePathname();
  return (
    <>
      {links.map((l) => {
        const active = l.href === root ? pathname === root : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              active ? "bg-sky-700 text-white shadow-sm" : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
