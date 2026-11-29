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

  if (!loading && !user) {
    return <p>Can&apos;t reach the API. Is the backend running on port 8000?</p>;
  }
  return <p>Loading...</p>;
}
