import { useEffect, useState } from "react";
import { api, BASE } from "./api/client";

export type Branding = { county_id: number; county_name: string; primary_color: string | null; has_logo: boolean; v: number };
export const logoUrl = (id: number, v: number) => `${BASE}/public/branding/${id}/logo?v=${v}`;

export function useBranding() {
  const [b, setB] = useState<Branding | null>(null);
  useEffect(() => { api("/branding").then(setB).catch(() => setB(null)); }, []);
  return b;
}