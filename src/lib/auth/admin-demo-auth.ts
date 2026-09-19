import type { UserRole } from "@/types/database";

export type AdminDemoUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
};

/** CMSデモ用アカウント（本番は Supabase Auth に置換） */
export const ADMIN_DEMO_USERS: AdminDemoUser[] = [
  {
    id: "admin-1",
    name: "システム管理者",
    email: "admin@macachette.test",
    password: "admin1234",
    role: "system_admin",
  },
  {
    id: "owner-1",
    name: "施設オーナー",
    email: "owner@macachette.test",
    password: "owner1234",
    role: "facility_manager",
  },
  {
    id: "staff-1",
    name: "現場スタッフ",
    email: "staff@macachette.test",
    password: "staff1234",
    role: "system_user",
  },
];

export type AdminSession = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

const SESSION_KEY = "macachette_admin_session";

export function getAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

export function setAdminSession(user: AdminSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearAdminSession() {
  localStorage.removeItem(SESSION_KEY);
}

export function loginAdminDemo(
  email: string,
  password: string,
): { ok: true; user: AdminSession } | { ok: false; error: string } {
  const found = ADMIN_DEMO_USERS.find(
    (u) => u.email === email.trim().toLowerCase() && u.password === password,
  );
  if (!found) {
    return { ok: false, error: "メールまたはパスワードが違います。" };
  }
  const user: AdminSession = {
    id: found.id,
    name: found.name,
    email: found.email,
    role: found.role,
  };
  setAdminSession(user);
  return { ok: true, user };
}
