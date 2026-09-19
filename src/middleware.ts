import { NextResponse, type NextRequest } from "next/server";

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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isExempt(pathname)) {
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
    // 判定失敗時は通す（CMSからOFFにできなくなるのを避ける）
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
