import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Create booking after successful payment (stub).
 * Uses service role to bypass RLS for guest inserts.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        ok: false,
        error: "Supabase service role が未設定です。",
        received: body,
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: false,
    error: "予約永続化は次フェーズで実装します。",
  });
}
