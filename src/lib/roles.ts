import type { UserRole } from "@/types/database";

export const ROLE_LABELS: Record<UserRole, string> = {
  system_admin: "システム管理者",
  facility_manager: "施設オーナー",
  system_user: "現場スタッフ",
};

export function canViewRevenue(role: UserRole | null | undefined) {
  return role === "system_admin" || role === "facility_manager";
}

export function canViewRevenueShare(role: UserRole | null | undefined) {
  return role === "system_admin";
}

export function canManageFacility(role: UserRole | null | undefined) {
  return role === "system_admin" || role === "facility_manager";
}

export function canViewBookings(role: UserRole | null | undefined) {
  return (
    role === "system_admin" ||
    role === "facility_manager" ||
    role === "system_user"
  );
}

export function canViewSystemLogs(role: UserRole | null | undefined) {
  return role === "system_admin";
}

export type AdminNavItem = {
  href: string;
  label: string;
  roles: UserRole[];
};

export const ADMIN_NAV: AdminNavItem[] = [
  {
    href: "/admin",
    label: "ダッシュボード",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/bookings",
    label: "予約一覧",
    roles: ["system_admin", "facility_manager", "system_user"],
  },
  {
    href: "/admin/slots",
    label: "予約枠公開",
    roles: ["system_admin", "facility_manager", "system_user"],
  },
  {
    href: "/admin/settings",
    label: "施設設定",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/options",
    label: "体験オプション",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/menu",
    label: "フード・ドリンク",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/posts",
    label: "イベント・お知らせ",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/media",
    label: "LP画像",
    roles: ["system_admin", "facility_manager"],
  },
  {
    href: "/admin/inquiries",
    label: "問い合わせ",
    roles: ["system_admin", "facility_manager", "system_user"],
  },
  {
    href: "/admin/revenue",
    label: "レベニューシェア",
    roles: ["system_admin"],
  },
  {
    href: "/admin/logs",
    label: "システムログ",
    roles: ["system_admin"],
  },
];

export function navForRole(role: UserRole) {
  return ADMIN_NAV.filter((item) => item.roles.includes(role));
}
