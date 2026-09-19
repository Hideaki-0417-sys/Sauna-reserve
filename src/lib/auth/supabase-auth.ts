import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export type StaffSession = SessionUser & {
  role: UserRole;
};

function mapUser(user: User): SessionUser {
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    name:
      (typeof meta.display_name === "string" && meta.display_name) ||
      (typeof meta.name === "string" && meta.name) ||
      user.email?.split("@")[0] ||
      "会員",
    email: user.email || "",
    phone: typeof meta.phone === "string" ? meta.phone : "",
  };
}

export function isSupabaseAuthReady() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

/** 顧客セッション（ブラウザ） */
export async function getSession(): Promise<SessionUser | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return mapUser(data.user);
}

export async function login(
  email: string,
  password: string,
): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const supabase = createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase が未設定です。環境変数を確認してください。",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message || "ログインに失敗しました。",
    };
  }

  return { ok: true, user: mapUser(data.user) };
}

export async function signup(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ ok: true; user: SessionUser } | { ok: false; error: string }> {
  const supabase = createClient();
  if (!supabase) {
    return {
      ok: false,
      error: "Supabase が未設定です。環境変数を確認してください。",
    };
  }

  const email = input.email.trim().toLowerCase();
  if (!input.name.trim() || !email || !input.phone.trim() || !input.password) {
    return { ok: false, error: "すべての項目を入力してください。" };
  }
  if (input.password.length < 6) {
    return { ok: false, error: "パスワードは6文字以上にしてください。" };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        display_name: input.name.trim(),
        phone: input.phone.trim(),
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!data.user) {
    return { ok: false, error: "登録に失敗しました。" };
  }

  // メール確認がONの場合は session が null になる
  if (!data.session) {
    return {
      ok: false,
      error:
        "確認メールを送信しました。メール内のリンクを開いてからログインしてください。（開発中は Authentication → Providers → Email の Confirm email をOFFにできます）",
    };
  }

  return { ok: true, user: mapUser(data.user) };
}

export async function logout() {
  const supabase = createClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}

/** CMS用：ログイン後に profiles.role を確認 */
export async function loginStaff(
  email: string,
  password: string,
): Promise<{ ok: true; user: StaffSession } | { ok: false; error: string }> {
  const result = await login(email, password);
  if (!result.ok) return result;

  const supabase = createClient();
  if (!supabase) {
    return { ok: false, error: "Supabase が未設定です。" };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, display_name, email")
    .eq("id", result.user.id)
    .maybeSingle();

  if (error) {
    return { ok: false, error: error.message };
  }

  const role = (profile?.role as UserRole | undefined) || "system_user";
  if (
    role !== "system_admin" &&
    role !== "facility_manager" &&
    role !== "system_user"
  ) {
    await logout();
    return { ok: false, error: "権限がありません。" };
  }

  // 顧客のみ（予約用）でも system_user なので、CMSは全員スタッフ想定。
  // 現場スタッフも含めてCMSログイン可（ナビで制限）。
  return {
    ok: true,
    user: {
      ...result.user,
      name: profile?.display_name || result.user.name,
      email: profile?.email || result.user.email,
      role,
    },
  };
}

export async function getStaffSession(): Promise<StaffSession | null> {
  const session = await getSession();
  if (!session) return null;

  const supabase = createClient();
  if (!supabase) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name, email")
    .eq("id", session.id)
    .maybeSingle();

  if (!profile?.role) return null;

  return {
    ...session,
    name: profile.display_name || session.name,
    email: profile.email || session.email,
    role: profile.role as UserRole,
  };
}

export function subscribeAuth(onChange: () => void) {
  const supabase = createClient();
  if (!supabase) return () => {};

  const { data } = supabase.auth.onAuthStateChange(() => {
    onChange();
  });
  return () => data.subscription.unsubscribe();
}
