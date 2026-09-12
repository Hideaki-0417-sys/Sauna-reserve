export type DemoUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
};

/** テスト用デモアカウント（本番では Supabase Auth に置換） */
export const DEMO_USERS: DemoUser[] = [
  {
    id: "demo-1",
    name: "デモ 太郎",
    email: "demo@macachette.test",
    phone: "09012345678",
    password: "demo1234",
  },
  {
    id: "demo-2",
    name: "山田 花子",
    email: "hanako@example.com",
    phone: "08098765432",
    password: "hanako123",
  },
];

const SESSION_KEY = "macachette_demo_session";
const USERS_KEY = "macachette_demo_users";

export type SessionUser = Omit<DemoUser, "password">;

function readExtraUsers(): DemoUser[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as DemoUser[]) : [];
  } catch {
    return [];
  }
}

function allUsers(): DemoUser[] {
  return [...DEMO_USERS, ...readExtraUsers()];
}

export function getSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function setSession(user: SessionUser) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event("macachette-auth"));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event("macachette-auth"));
}

export function loginDemo(
  email: string,
  password: string,
): { ok: true; user: SessionUser } | { ok: false; error: string } {
  const found = allUsers().find(
    (u) =>
      u.email.toLowerCase() === email.trim().toLowerCase() &&
      u.password === password,
  );
  if (!found) {
    return { ok: false, error: "メールアドレスまたはパスワードが正しくありません。" };
  }
  const { password: _, ...user } = found;
  setSession(user);
  return { ok: true, user };
}

export function signupDemo(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): { ok: true; user: SessionUser } | { ok: false; error: string } {
  const email = input.email.trim().toLowerCase();
  if (!input.name.trim() || !email || !input.phone.trim() || !input.password) {
    return { ok: false, error: "すべての項目を入力してください。" };
  }
  if (input.password.length < 6) {
    return { ok: false, error: "パスワードは6文字以上にしてください。" };
  }
  if (allUsers().some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, error: "このメールアドレスは既に登録されています。" };
  }

  const user: DemoUser = {
    id: `local-${Date.now()}`,
    name: input.name.trim(),
    email,
    phone: input.phone.trim(),
    password: input.password,
  };

  const extras = readExtraUsers();
  extras.push(user);
  localStorage.setItem(USERS_KEY, JSON.stringify(extras));

  const { password: _, ...session } = user;
  setSession(session);
  return { ok: true, user: session };
}
