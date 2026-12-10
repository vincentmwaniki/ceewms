import { createContext, useContext, useState, ReactNode } from "react";
import { api } from "../api/client";
export type Role = "national_admin"|"county_admin"|"legal_officer"|"officer"|"cwo_supervisor"|"finance"|"waste_officer"|"citizen";
type User = { name: string; role: Role; countyName?: string } | null;
const Ctx = createContext<any>(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(JSON.parse(localStorage.getItem("user") || "null"));
  async function login(identifier: string, password: string) {
    const r = await api("/auth/login", { method: "POST", body: { identifier, password } }); // backend returns { token, user }
    localStorage.setItem("token", r.token); localStorage.setItem("user", JSON.stringify(r.user)); setUser(r.user); return r.user;
  }
  function logout() { localStorage.clear(); setUser(null); }
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}
