"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/components/user-context";

// Home: send each role to its dashboard.
export default function Home() {
  const { user, loading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!user) return;
    router.replace(user.role === "vested_admin" ? "/admin" : `/parish/${user.parish_id}`);
  }, [user, router]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-16 text-center">
      {!loading && !user
        ? <p>Waiting for the backend on port 8000. This page will load on its own once it&apos;s running.</p>
        : <p>Loading...</p>}
    </main>
  );
}
