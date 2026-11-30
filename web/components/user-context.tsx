"use client";

// DEMO ONLY: role switcher state. Replace with real login (JWT) later.
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiGet, setApiUser } from "@/lib/api";
import type { DemoUser } from "@/lib/types";

const STORAGE_KEY = "vested-demo-user";

interface UserCtx {
  users: DemoUser[];
  user: DemoUser | null;
  setUserId: (id: number) => void;
  loading: boolean;
}

const Ctx = createContext<UserCtx>({ users: [], user: null, setUserId: () => {}, loading: true });

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [userId, setUserIdState] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    // If the backend isn't up yet, keep trying every 3 seconds instead of sitting on "Loading..."
    const load = () => {
      apiGet<DemoUser[]>("/api/users")
        .then((list) => {
          if (stopped) return;
          setUsers(list);
          let saved: number | null = null;
          try {
            saved = Number(localStorage.getItem(STORAGE_KEY)) || null;
          } catch {}
          const fallback = list.find((u) => u.role === "business_manager") ?? list[0];
          const chosen = list.find((u) => u.id === saved) ?? fallback;
          if (chosen) {
            setApiUser(chosen.id);
            setUserIdState(chosen.id);
          }
          setLoading(false);
        })
        .catch(() => {
          if (stopped) return;
          setLoading(false);
          timer = setTimeout(load, 3000);
        });
    };
    load();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const value = useMemo<UserCtx>(() => {
    const user = users.find((u) => u.id === userId) ?? null;
    return {
      users,
      user,
      loading,
      setUserId: (id: number) => {
        setApiUser(id);
        setUserIdState(id);
        try {
          localStorage.setItem(STORAGE_KEY, String(id));
        } catch {}
      },
    };
  }, [users, userId, loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useUser = () => useContext(Ctx);
