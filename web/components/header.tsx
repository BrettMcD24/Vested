"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "./user-context";
import { ROLE_LABELS } from "@/lib/format";

export function Header() {
  const { users, user, setUserId } = useUser();
  const router = useRouter();
  const parishId = user?.parish_id;

  return (
    <header className="border-b border-gray-300 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold">
          Vested
        </Link>
        <nav className="flex gap-3 text-sm">
          {user?.role === "vested_admin" && <Link href="/admin" className="underline">Team console</Link>}
          {parishId && <Link href={`/parish/${parishId}`} className="underline">This week</Link>}
          {parishId && <Link href={`/parish/${parishId}/donors`} className="underline">Legacy donors</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-900">Demo data</span>
          <label htmlFor="role-switch" className="text-gray-600">Viewing as</label>
          <select
            id="role-switch"
            className="rounded border border-gray-300 px-2 py-1"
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
