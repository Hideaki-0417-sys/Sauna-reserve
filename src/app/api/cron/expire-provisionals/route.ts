import { NextResponse } from "next/server";
import {
  expireProvisionals,
  sendReminders,
} from "@/lib/booking/expire-provisionals";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * 期限切れ仮予約の自動解除＋来店前日リマインド。
 * Vercel Cron から呼ばれる（vercel.json）。CRON_SECRET で保護する。
 * Vercel は Authorization: Bearer <CRON_SECRET> を付けて呼び出す。
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET が未設定です。" },
      { status: 503 },
    );
  }
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Supabase が未設定です。" }, { status: 503 });
  }

  try {
    const expired = await expireProvisionals(admin);
    const reminded = await sendReminders(admin);
    return NextResponse.json({ ok: true, ...expired, ...reminded });
  } catch (err) {
    console.error("[cron] expire-provisionals failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "cron failed" },
      { status: 500 },
    );
  }
}
