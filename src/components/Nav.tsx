"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/painel", label: "Painel" },
  { href: "/repasses", label: "Repasses" },
  { href: "/importar", label: "Importar agenda" },
  { href: "/fisioterapeutas", label: "Fisioterapeutas" },
  { href: "/especialidades", label: "Especialidades e convênios" },
  { href: "/seguranca", label: "Privacidade e segurança" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
              active ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
