import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

const FACILITY_ID = "00000000-0000-0000-0000-000000000001";

function isExempt(pathname: string) {
  if (pathname.startsWith("/admin")) return true;
  if (pathname.startsWith("/api/admin")) return true;
  if (pathname.startsWith("/api/maintenance")) return true;
  if (pathname === "/maintenance") return true;
  if (pathname.startsWith("/_next")) return true;
  if (pathname.startsWith("/images")) return true;
  if (pathname === "/favicon.ico") return true;
  return false;
}

async function isMaintenanceOn(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase
      .from("facility_settings")
      .select("maintenance_mode")
      .eq("id", FACILITY_ID)
      .maybeSingle();
    if (error) return false;
    return Boolean(data?.maintenance_mode);
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isExempt(pathname)) {
    return NextResponse.next();
  }

  const on = await isMaintenanceOn();
  if (!on) {
    return NextResponse.next();
  }

  const dest = request.nextUrl.clone();
  dest.pathname = "/maintenance";
  dest.search = "";
  return NextResponse.redirect(dest);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
