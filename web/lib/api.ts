// API helpers. DEMO ONLY: the selected user id rides in the X-User-Id header.
// When real login lands, swap this for the JWT (Authorization: Bearer ...) like Ted's Scheduler.

let currentUserId: number | null = null;

export function setApiUser(id: number | null) {
  currentUserId = id;
}

function headers(extra?: HeadersInit): HeadersInit {
  return {
    "Content-Type": "application/json",
    ...(currentUserId ? { "X-User-Id": String(currentUserId) } : {}),
    ...extra,
  };
}

/* ---------- Waking the demo server ----------
   The hosted API sleeps when nobody has used it for a while and takes 30-60 seconds to start again.
   While it does, requests fail, hang, or come back as a gateway error page instead of JSON. We treat all
   of those as "waking up": a notice shows (components/waking-notice.tsx), data requests keep retrying,
   and the first successful response clears it. */

export class ServerWakingError extends Error {
  constructor() {
    super("The demo server is waking up");
    this.name = "ServerWakingError";
  }
}

export const isWaking = (e: unknown) => e instanceof ServerWakingError;

let waking = false;
const listeners = new Set<() => void>();
function setWaking(v: boolean) {
  if (waking === v) return;
  waking = v;
  listeners.forEach((l) => l());
}
export const wakingStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => waking,
  getServer: () => false,
};

const GATEWAY = new Set([502, 503, 504]);

async function request(path: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000); // a waking server can leave a request hanging
  let res: Response;
  try {
    res = await fetch(path, { ...init, signal: controller.signal });
  } catch {
    setWaking(true);
    throw new ServerWakingError();
  } finally {
    clearTimeout(timer);
  }
  const json = (res.headers.get("content-type") ?? "").includes("application/json");
  if (GATEWAY.has(res.status) || !json) {
    setWaking(true);
    throw new ServerWakingError();
  }
  setWaking(false);
  return res;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await request(path, { headers: headers() });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export async function apiSend<T>(path: string, method: "POST" | "PATCH", body?: unknown): Promise<T> {
  const res = await request(path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

// SWR key helper: [path, userId] so switching users refetches everything.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const swrFetcher = <T = any>([path]: [string, number | null]) => apiGet<T>(path);
