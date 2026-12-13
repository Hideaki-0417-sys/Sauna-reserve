export type UserRole = "system_admin" | "facility_manager" | "system_user";

export type BookingStatus =
  | "pending_payment"
  | "confirmed"
  | "cancelled"
  | "completed"
  | "refunded";

export type FacilitySettings = {
  id: string;
  name: string;
  tagline: string | null;
  open_time: string;
  close_time: string;
  slot_duration_minutes: number;
  cleaning_buffer_minutes: number;
  base_price_yen: number;
  base_guests: number;
  extra_guest_price_yen: number;
  cancel_policy_markdown: string;
  timezone: string;
  maintenance_mode?: boolean;
  maintenance_message?: string | null;
  /** Customers may book today through today + N days (Asia/Tokyo). */
  booking_horizon_days?: number;
  /** Reject when now > (slot start − N minutes). */
  cutoff_minutes?: number;
  instagram_url?: string | null;
  /** 仮予約を本予約にするまでの営業日数（土日を除く）。旧設定。分単位設定を優先。 */
  payment_confirm_business_days?: number;
  /** 確認画面の仮押さえ有効期限（分）。 */
  provisional_hold_minutes?: number;
  /** 決済待ち仮予約の有効期限（分）。 */
  provisional_payment_minutes?: number;
  /** 予約合計ごとの Airペイ決済URL。 */
  airpay_payment_links?: { amountYen: number; url: string }[];
};

export type SlotMaster = {
  id: string;
  slot_date: string;
  start_at: string | null;
  is_published: boolean;
};

export type OptionItem = {
  id: string;
  name: string;
  description: string | null;
  price_yen: number;
  category: string;
  is_active: boolean;
  sort_order: number;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  price_yen: number;
  category: "food" | "drink";
  is_active: boolean;
  sort_order: number;
  image_url: string | null;
  /** Airペイ オンライン決済リンク。未設定なら決済ボタンを出さない。 */
  airpay_payment_url?: string | null;
};

export type MediaPurpose = "hero" | "gallery" | "amenity" | "other";

export type MediaAsset = {
  id: string;
  purpose: MediaPurpose;
  title: string | null;
  storage_path: string;
  public_url: string | null;
  alt_text: string | null;
  sort_order: number;
  is_active: boolean;
};

export type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body_markdown: string;
  cover_image_url: string | null;
  is_published: boolean;
  published_at: string | null;
  booking_enabled?: boolean;
  booking_note?: string | null;
  booking_start_at?: string | null;
  booking_guests?: number | null;
  booking_price_yen?: number | null;
  /** 最初の開催日時と同じ曜日・時刻で毎週繰り返す。 */
  booking_recurring?: boolean;
  /** 定期開催の最終日（YYYY-MM-DD）。回数指定とは排他。 */
  booking_recurrence_until?: string | null;
  /** 定期開催の回数（初回を含む）。終了日指定とは排他。 */
  booking_recurrence_count?: number | null;
};

export type Booking = {
  id: string;
  booking_number?: string | null;
  start_at: string;
  end_at: string;
  occupied_until: string;
  guest_count: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  status: BookingStatus;
  total_amount_yen: number;
};

export const DEFAULT_FACILITY: FacilitySettings = {
  id: "00000000-0000-0000-0000-000000000001",
  name: "sauna ENTO",
  tagline: "都会の静寂を、独占する。",
  open_time: "08:00",
  close_time: "05:00",
  slot_duration_minutes: 120,
  cleaning_buffer_minutes: 30,
  base_price_yen: 18000,
  base_guests: 2,
  extra_guest_price_yen: 3000,
  cancel_policy_markdown:
    "## キャンセルポリシー\n\n- **2日前まで**: 全額返金\n- **前日・当日**: キャンセル料 100%（返金なし）\n",
  timezone: "Asia/Tokyo",
  maintenance_mode: false,
  maintenance_message: null,
  booking_horizon_days: 14,
  cutoff_minutes: 15,
  instagram_url: null,
  payment_confirm_business_days: 2,
  provisional_hold_minutes: 10,
  provisional_payment_minutes: 1440,
  airpay_payment_links: [],
};

export const REVENUE_SHARE_RATE = 0.05;
