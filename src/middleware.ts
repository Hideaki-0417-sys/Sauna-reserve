import { NextResponse, type NextRequest } from "next/server";
import { isMaintenanceExemptPath } from "@/lib/maintenance-paths";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isMaintenanceExemptPath(pathname)) {
    return NextResponse.next();
  }

  try {
    const url = new URL("/api/maintenance", request.nextUrl.origin);
    const res = await fetch(url, {
      cache: "no-store",
      headers: { "x-maintenance-check": "1" },
    });
    if (res.ok) {
      const json = (await res.json()) as { maintenance?: boolean };
      if (json.maintenance) {
        const dest = request.nextUrl.clone();
        dest.pathname = "/maintenance";
        dest.search = "";
        return NextResponse.redirect(dest);
      }
    }
  } catch {
    // 判定失敗時は通す
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
