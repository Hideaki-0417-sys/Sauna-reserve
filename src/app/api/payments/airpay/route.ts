import { NextResponse } from "next/server";
import { findAirpayLink, parseAirpayAmountLinks } from "@/lib/booking/airpay-links";
import {
  clampHoldMinutes,
  clampPaymentMinutes,
  DEFAULT_PROVISIONAL_HOLD_MINUTES,
  DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
} from "@/lib/booking/provisional-settings";
import { FACILITY_ID } from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";

/** 公開：合計金額に対応する Airペイ URL と、仮押さえ・仮予約の期限（分）。 */
export async function GET(request: Request) {
  const amount = Math.floor(
    Number(new URL(request.url).searchParams.get("amount") || 0),
  );
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({
      url: null,
      holdMinutes: DEFAULT_PROVISIONAL_HOLD_MINUTES,
      paymentMinutes: DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
    });
  }

  let { data, error } = await admin
    .from("facility_settings")
    .select(
      "airpay_payment_links, provisional_hold_minutes, provisional_payment_minutes",
    )
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (
    error &&
    (error.message.includes("provisional_hold_minutes") ||
      error.message.includes("provisional_payment_minutes"))
  ) {
    const fb = await admin
      .from("facility_settings")
      .select("airpay_payment_links")
      .eq("id", FACILITY_ID)
      .maybeSingle();
    data = fb.data
      ? {
          ...fb.data,
          provisional_hold_minutes: DEFAULT_PROVISIONAL_HOLD_MINUTES,
          provisional_payment_minutes: DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
        }
      : null;
    error = fb.error;
  }

  if (error || !data) {
    return NextResponse.json({
      url: null,
      holdMinutes: DEFAULT_PROVISIONAL_HOLD_MINUTES,
      paymentMinutes: DEFAULT_PROVISIONAL_PAYMENT_MINUTES,
    });
  }

  const links = parseAirpayAmountLinks(data.airpay_payment_links).links;

  return NextResponse.json({
    url: amount > 0 ? findAirpayLink(links, amount) : null,
    holdMinutes: clampHoldMinutes(data.provisional_hold_minutes),
    paymentMinutes: clampPaymentMinutes(data.provisional_payment_minutes),
  });
}
