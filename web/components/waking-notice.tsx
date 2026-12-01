"use client";

// Shown while the hosted demo server is starting up, and SWR settings that keep retrying until it's ready.
import { useSyncExternalStore } from "react";
import { SWRConfig } from "swr";
import { isWaking, wakingStore } from "@/lib/api";

export function WakingNotice() {
  const waking = useSyncExternalStore(wakingStore.subscribe, wakingStore.get, wakingStore.getServer);
  if (!waking) return null;
  return (
    <div role="status" aria-live="polite"
         className="no-print fixed left-1/2 top-4 z-[60] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-panel border border-line bg-surface px-4 py-3 font-sans text-sm text-ink shadow-[0_4px_16px_rgba(41,39,36,0.12)]">
      <span aria-hidden className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-line border-t-burgundy motion-reduce:animate-none" />
      <span>
        <span className="font-semibold">Waking up the demo server.</span>{" "}
        <span className="text-ink-2">This takes about 30 seconds. The page will load on its own.</span>
      </span>
    </div>
  );
}

// While the server wakes, retry every 3 seconds for up to about two minutes; otherwise SWR's normal backoff
export function RetryWhileWaking({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig value={{
      onErrorRetry: (error, _key, config, revalidate, { retryCount }) => {
        if (isWaking(error)) {
          if (retryCount < 40) setTimeout(() => revalidate({ retryCount }), 3000);
          return;
        }
        if (retryCount >= 3) return;
        setTimeout(() => revalidate({ retryCount }), (config.errorRetryInterval ?? 5000) * 2 ** retryCount);
      },
    }}>
      {children}
    </SWRConfig>
  );
}
