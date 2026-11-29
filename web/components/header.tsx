"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useUser } from "./user-context";
import { Wordmark } from "./wordmark";
import { ROLE_LABELS } from "@/lib/format";

export function Header() {
  const { users, user, setUserId } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  if (pathname.startsWith("/legacy")) return null; // the public legacy page has its own header

  // Vested can open any parish; then the parish links follow the parish in the URL
  const fromPath = pathname.match(/^\/parish\/(\d+)/)?.[1];
  const parishId = user?.role === "vested_admin" ? fromPath : user?.parish_id ?? undefined;
  const links: { href: string; label: string }[] = [];
  if (user?.role === "vested_admin") links.push({ href: "/admin", label: "Team console" });
  if (parishId) {
    links.push({ href: `/parish/${parishId}`, label: user?.role === "pastor" ? "Letters to sign" : "This week" });
    links.push({ href: `/parish/${parishId}/donor-care`, label: "Donor care" });
    links.push({ href: `/parish/${parishId}/donors`, label: "Legacy list" });
  }

  return (
    <header className="no-print bg-burgundy">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" aria-label="Vested home"><Wordmark /></Link>
        <nav className="flex flex-wrap gap-4 text-sm">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <Link key={l.href} href={l.href}
                    className={`border-b pb-0.5 ${active ? "border-gold-light text-cream" : "border-transparent text-taupe hover:text-cream"}`}>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <label htmlFor="role-switch" className="text-taupe">Viewing as</label>
          <select
            id="role-switch"
            className="rounded border border-burgundy-deep bg-burgundy-deep px-2 py-1 text-cream"
            value={user?.id ?? ""}
            onChange={(e) => {
              const next = users.find((u) => u.id === Number(e.target.value));
              if (!next) return;
              setUserId(next.id);
              router.push(next.role === "vested_admin" ? "/admin" : `/parish/${next.parish_id}`);
            }}
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({ROLE_LABELS[u.role]}{u.parish_name ? `, ${u.parish_name}` : ""})
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
