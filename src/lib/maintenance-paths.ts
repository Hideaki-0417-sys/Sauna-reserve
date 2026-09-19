/** メンテナンス中でも通すパス */
export function isMaintenanceExemptPath(pathname: string) {
  if (pathname === "/") return true; // LP
  if (pathname.startsWith("/admin")) return true;
  if (pathname.startsWith("/api/admin")) return true;
  if (pathname.startsWith("/api/maintenance")) return true;
  if (pathname === "/maintenance") return true;
  if (pathname.startsWith("/_next")) return true;
  if (pathname.startsWith("/images")) return true;
  if (pathname === "/favicon.ico") return true;
  return false;
}
