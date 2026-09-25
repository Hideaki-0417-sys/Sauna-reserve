import { NextResponse } from "next/server";
import {
  DEFAULT_PUBLIC_FACILITY,
  fetchPublicFacility,
} from "@/lib/facility-public";
import { createAdminClient } from "@/lib/supabase/admin";

/** 公開：施設の予約ルール・Instagram 等（認証不要） */
export async function GET() {
  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ facility: DEFAULT_PUBLIC_FACILITY });
  }

  const facility = await fetchPublicFacility(admin);
  return NextResponse.json({ facility });
}
