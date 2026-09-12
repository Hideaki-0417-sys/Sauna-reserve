import { NextResponse } from "next/server";

/**
 * Square payment intent / charge endpoint (stub).
 * Wire Web Payments SDK token → Payments API here.
 */
export async function POST() {
  if (!process.env.SQUARE_ACCESS_TOKEN) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SQUARE_ACCESS_TOKEN が未設定です。Sandbox キー設定後に有効化してください。",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: false,
    error: "Square Payments API 連携は次フェーズで実装します。",
  });
}
