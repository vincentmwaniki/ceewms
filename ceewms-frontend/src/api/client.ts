// ONE place that talks to the backend. Change VITE_API_URL in .env to point to it.
export const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
export const getToken = () => localStorage.getItem("token");
export async function api(path: string, opts: { method?: string; body?: any; form?: FormData } = {}) {
  const headers: Record<string, string> = {};
  const t = getToken(); if (t) headers.Authorization = `Bearer ${t}`;
  if (opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, {
    method: opts.method || "GET", headers,
    body: opts.form ? opts.form : opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) { let m = ""; try { m = (await res.json()).error || ""; } catch (e) {} throw new Error(res.status + " " + (m || res.statusText)); }
  return res.status === 204 ? null : res.json();
}
// NOTE: the county comes from the login token ON THE SERVER. Never trust the browser for it.

// Fetches a protected file with the login token and returns a temporary address the browser can show
export async function apiBlob(path: string) {
  const t = getToken();
  const res = await fetch(BASE + path, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
  if (!res.ok) throw new Error(String(res.status));
  return URL.createObjectURL(await res.blob());
}