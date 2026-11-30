import { NextResponse } from "next/server";
import { findAirpayLink, parseAirpayAmountLinks } from "@/lib/booking/airpay-links";
import { DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS } from "@/lib/booking/business-days";
import { FACILITY_ID } from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";

/** 公開：合計金額に対応する Airペイ URL と、仮予約の営業日数。 */
export async function GET(request: Request) {
  const amount = Math.floor(
    Number(new URL(request.url).searchParams.get("amount") || 0),
  );
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({
      url: null,
      businessDays: DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS,
    });
  }

  const { data, error } = await admin
    .from("facility_settings")
    .select("payment_confirm_business_days, airpay_payment_links")
    .eq("id", FACILITY_ID)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({
      url: null,
      businessDays: DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS,
    });
  }

  const businessDays =
    Number(data.payment_confirm_business_days) ||
    DEFAULT_PAYMENT_CONFIRM_BUSINESS_DAYS;
  const links = parseAirpayAmountLinks(data.airpay_payment_links).links;

  return NextResponse.json({
    url: amount > 0 ? findAirpayLink(links, amount) : null,
    businessDays,
  });
}
