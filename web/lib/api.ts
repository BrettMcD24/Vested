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

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: headers() });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export async function apiSend<T>(path: string, method: "POST" | "PATCH", body?: unknown): Promise<T> {
  const res = await fetch(path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

// SWR key helper: [path, userId] so switching users refetches everything.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const swrFetcher = <T = any>([path]: [string, number | null]) => apiGet<T>(path);
