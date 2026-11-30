"use client";

// Keeps old links working after pages were renamed.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [to, router]);
  return <main className="px-6 py-8 text-ink-2">Opening…</main>;
}
