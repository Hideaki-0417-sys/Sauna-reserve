import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeSystemLog } from "@/lib/system-log";

async function requireStaff() {
  const supabase = await createClient();
  if (!supabase) return { error: "未設定", status: 503 as const };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "ログインが必要です。", status: 401 as const };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role;
  if (
    role !== "system_admin" &&
    role !== "facility_manager" &&
    role !== "system_user"
  ) {
    return { error: "権限がありません。", status: 403 as const };
  }
  return { user, role };
}

export type InquiryReply = {
  id: string;
  at: string;
  body: string;
};

export async function GET() {
  const auth = await requireStaff();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const { data, error } = await admin
    .from("inquiries")
    .select(
      "id, subject, body, status, customer_name, customer_email, replies, created_at, updated_at",
    )
    .order("created_at", { ascending: false });

  if (error) {
    if (
      error.message.includes("customer_name") ||
      error.message.includes("replies")
    ) {
      const fb = await admin
        .from("inquiries")
        .select("id, subject, body, status, created_at, updated_at")
        .order("created_at", { ascending: false });
      if (fb.error) {
        return NextResponse.json({ error: fb.error.message }, { status: 500 });
      }
      return NextResponse.json({
        inquiries: (fb.data || []).map((r) => ({
          id: r.id,
          receivedAt: r.created_at,
          name: "（名前なし）",
          email: "",
          body: r.body,
          subject: r.subject,
          status: r.status,
          replies: [] as InquiryReply[],
        })),
        warning:
          "問い合わせ拡張列が未作成です。20260919000003_cms_persistence.sql を実行してください。",
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const inquiries = (data || []).map((r) => ({
    id: r.id as string,
    receivedAt: r.created_at as string,
    name: (r.customer_name as string) || "（名前なし）",
    email: (r.customer_email as string) || "",
    body: r.body as string,
    subject: r.subject as string,
    status: r.status as string,
    replies: (Array.isArray(r.replies) ? r.replies : []) as InquiryReply[],
  }));

  return NextResponse.json({ inquiries });
}

export async function POST(request: Request) {
  // public contact form via service role
  const body = (await request.json()) as {
    name?: string;
    email?: string;
    message?: string;
  };

  const name = (body.name || "").trim();
  const email = (body.email || "").trim();
  const message = (body.message || "").trim();
  if (!name || !email || !message) {
    return NextResponse.json({ error: "必須項目を入力してください。" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const payload: Record<string, unknown> = {
    subject: `お問い合わせ（${name}）`,
    body: message,
    status: "open",
    customer_name: name,
    customer_email: email,
    replies: [],
  };

  let { data, error } = await admin
    .from("inquiries")
    .insert(payload)
    .select("id")
    .single();

  if (error && (error.message.includes("customer_name") || error.message.includes("replies"))) {
    const fb = await admin
      .from("inquiries")
      .insert({
        subject: `お問い合わせ（${name} / ${email}）`,
        body: message,
        status: "open",
      })
      .select("id")
      .single();
    data = fb.data;
    error = fb.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeSystemLog({
    category: "inquiries",
    message: `新規問い合わせを受信: ${name}`,
    meta: { inquiryId: data?.id, email },
  });

  return NextResponse.json({ ok: true, id: data?.id });
}

export async function PATCH(request: Request) {
  const auth = await requireStaff();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json()) as {
    id?: string;
    replyBody?: string;
    status?: string;
  };

  if (!body.id) {
    return NextResponse.json({ error: "id が必要です。" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "未設定" }, { status: 503 });
  }

  const { data: current, error: curErr } = await admin
    .from("inquiries")
    .select("replies")
    .eq("id", body.id)
    .maybeSingle();

  if (curErr || !current) {
    return NextResponse.json({ error: "見つかりません。" }, { status: 404 });
  }

  const replies = Array.isArray(current.replies)
    ? [...(current.replies as InquiryReply[])]
    : [];

  if (body.replyBody?.trim()) {
    replies.push({
      id: `r-${Date.now()}`,
      at: new Date().toLocaleString("ja-JP", { hour12: false }),
      body: body.replyBody.trim(),
    });
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    replies,
  };
  if (body.status) patch.status = body.status;

  const { error } = await admin.from("inquiries").update(patch).eq("id", body.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeSystemLog({
    actorId: auth.user.id,
    category: "inquiries",
    message: body.replyBody?.trim()
      ? "問い合わせに返信しました"
      : "問い合わせを更新しました",
    meta: { inquiryId: body.id },
  });

  return NextResponse.json({ ok: true });
}
