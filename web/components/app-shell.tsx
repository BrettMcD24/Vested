"use client";

// The administrative frame: a persistent left sidebar with the parish selector and navigation,
// and the demo role switcher tucked at the bottom, away from the main navigation.
// The public legacy page and printed letters don't use it.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { CalendarCheck, ChevronsUpDown, ExternalLink, LayoutGrid, Mail, Menu, PenLine, Users, X } from "lucide-react";
import { swrFetcher } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/format";
import { useUser } from "./user-context";
import { Avatar } from "./ui";

type Workspace = { id: number; name: string; town: string; slug: string };

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The mobile menu belongs to the page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean) => setOpenOn(v ? pathname : null);

  if (pathname.startsWith("/legacy")) return <>{children}</>;

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      {/* Small screens: a slim top bar that opens the sidebar */}
      <div className="no-print sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-line bg-sidebar px-3 md:hidden">
        <button type="button" aria-label="Open navigation" onClick={() => setOpen(true)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-2 hover:bg-hover">
          <Menu size={18} />
        </button>
        <Wordmark />
      </div>

      {open && <div className="no-print fixed inset-0 z-40 bg-ink/30 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
      {/* The column itself carries the sidebar color so it runs the full height of long pages */}
      <div className="no-print md:border-r md:border-line md:bg-sidebar">
      <aside className={`no-print fixed inset-y-0 left-0 z-50 w-[260px] border-r border-line bg-sidebar transition-transform md:sticky md:top-0 md:h-screen md:w-auto md:translate-x-0 md:border-r-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <Sidebar onClose={() => setOpen(false)} />
      </aside>
      </div>

      <div className="min-w-0">
        <p className="no-print border-b border-line px-6 py-1.5 text-[12px] text-ink-2">
          Illustrative demo: all St. Agnes data shown is fictional and for demonstration only.
        </p>
        {children}
      </div>
    </div>
  );
}

function Wordmark() {
  return (
    <span className="font-display text-xl tracking-[0.18em] text-burgundy">
      <span className="text-gold">V</span>ESTED
    </span>
  );
}

function Sidebar({ onClose }: { onClose: () => void }) {
  const { user, users, setUserId } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const { data: workspaces } = useSWR<Workspace[]>(user ? ["/api/workspaces", user.id] : null, swrFetcher);

  const isVested = user?.role === "vested_admin";
  const fromPath = Number(pathname.match(/^\/parish\/(\d+)/)?.[1]) || null;
  const parishId = isVested ? fromPath : user?.parish_id ?? null;
  const parish = workspaces?.find((w) => w.id === parishId);

  const nav: { href: string; label: string; icon: React.ReactNode; external?: boolean; match?: (p: string) => boolean }[] = [];
  if (isVested) nav.push({ href: "/admin", label: "Team console", icon: <LayoutGrid size={16} /> });
  if (parishId) {
    const base = `/parish/${parishId}`;
    const home = (p: string) => p === base;
    if (user?.role === "pastor") {
      nav.push({ href: base, label: "Letters to sign", icon: <PenLine size={16} />, match: home });
    } else {
      nav.push({ href: base, label: "This week", icon: <CalendarCheck size={16} />, match: home });
      nav.push({ href: `${base}/correspondence`, label: "Correspondence", icon: <Mail size={16} /> });
    }
    nav.push({ href: `${base}/households`, label: "Households", icon: <Users size={16} /> });
    if (parish) nav.push({ href: `/legacy/${parish.slug}`, label: "Legacy page", icon: <ExternalLink size={16} />, external: true });
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <Link href="/" aria-label="Vested home"><Wordmark /></Link>
        <button type="button" aria-label="Close navigation" onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-2 hover:bg-hover md:hidden">
          <X size={16} />
        </button>
      </div>

      {/* Parish / workspace selector */}
      <div className="px-3">
        {isVested ? (
          <label className="relative block">
            <span className="sr-only">Parish</span>
            <select
              className="h-11 w-full appearance-none rounded-control border border-line bg-surface pl-3 pr-8 text-sm font-semibold text-ink"
              value={parishId ?? ""}
              onChange={(e) => router.push(e.target.value ? `/parish/${e.target.value}` : "/admin")}
            >
              <option value="">All parishes</option>
              {workspaces?.map((w) => <option key={w.id} value={w.id}>{w.name}, {w.town}</option>)}
            </select>
            <ChevronsUpDown size={14} className="pointer-events-none absolute right-2.5 top-3.5 text-ink-3" />
          </label>
        ) : (
          <div className="rounded-control border border-line bg-surface px-3 py-2">
            <div className="text-sm font-semibold text-ink">{parish?.name ?? "Your parish"}</div>
            <div className="text-meta text-ink-2">{parish ? `${parish.town}, MA` : " "}</div>
          </div>
        )}
      </div>

      <nav className="mt-4 flex-1 space-y-0.5 px-3" aria-label="Main">
        {nav.map((item) => {
          const active = item.match ? item.match(pathname) : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} target={item.external ? "_blank" : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-9 items-center gap-2.5 rounded-control px-2.5 text-[15px] transition-colors ${active ? "bg-surface font-semibold text-burgundy shadow-[inset_2px_0_0_var(--color-burgundy)]" : "text-ink-2 hover:bg-hover hover:text-ink"}`}>
              <span className={active ? "text-burgundy" : "text-ink-3"}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Demo only: who you're viewing as */}
      <div className="border-t border-line px-3 py-3">
        <div className="mb-1.5 px-1 text-[12px] text-ink-3">Demo: viewing as</div>
        <label className="relative flex items-center gap-2.5 rounded-control px-1 py-1 hover:bg-hover">
          {user && <Avatar name={user.name} size="sm" />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink">{user?.name ?? "Loading..."}</span>
            <span className="block truncate text-[12px] text-ink-2">
              {user ? ROLE_LABELS[user.role] : ""}{user?.parish_name ? `, ${user.parish_name}` : ""}
            </span>
          </span>
          <ChevronsUpDown size={14} className="text-ink-3" />
          <select
            id="role-switch"
            aria-label="Demo: view as"
            className="absolute inset-0 cursor-pointer opacity-0"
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
        </label>
      </div>
    </div>
  );
}
