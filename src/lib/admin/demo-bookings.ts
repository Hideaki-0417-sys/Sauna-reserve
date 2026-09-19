import { addDays, format } from "date-fns";

export type DemoBookingRow = {
  id: string;
  date: string; // yyyy-MM-dd
  time: string;
  name: string;
  guests: number;
  aroma: string;
  swim: "rental" | "bring";
  total: number;
  status: "confirmed" | "cancelled";
  visited: boolean;
  aromaChecked: boolean;
  swimChecked: boolean;
  memo: string;
};

const today = startOfTodayLocal();

function startOfTodayLocal() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function ymd(offset: number) {
  return format(addDays(today, offset), "yyyy-MM-dd");
}

/** 本日以降を含むデモ予約（全権限で同じ一覧を見せる） */
export const DEMO_BOOKINGS: DemoBookingRow[] = [
  {
    id: "b1",
    date: ymd(0),
    time: "10:00–12:00",
    name: "山田 花子",
    guests: 2,
    aroma: "フローラル",
    swim: "rental",
    total: 19000,
    status: "confirmed",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "",
  },
  {
    id: "b2",
    date: ymd(0),
    time: "15:00–17:00",
    name: "佐藤 一郎",
    guests: 2,
    aroma: "ウッディ",
    swim: "bring",
    total: 18000,
    status: "confirmed",
    visited: true,
    aromaChecked: true,
    swimChecked: true,
    memo: "水風呂希望あり",
  },
  {
    id: "b3",
    date: ymd(0),
    time: "18:00–20:00",
    name: "鈴木 美咲",
    guests: 3,
    aroma: "シトラス",
    swim: "rental",
    total: 24000,
    status: "confirmed",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "",
  },
  {
    id: "b4",
    date: ymd(1),
    time: "12:30–14:30",
    name: "高橋 健",
    guests: 2,
    aroma: "ウッディ",
    swim: "bring",
    total: 18000,
    status: "confirmed",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "",
  },
  {
    id: "b5",
    date: ymd(2),
    time: "18:00–20:00",
    name: "伊藤 あかり",
    guests: 4,
    aroma: "フローラル",
    swim: "rental",
    total: 30000,
    status: "confirmed",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "記念日利用",
  },
  {
    id: "b6",
    date: ymd(5),
    time: "10:00–12:00",
    name: "山田 花子",
    guests: 2,
    aroma: "シトラス",
    swim: "bring",
    total: 18000,
    status: "confirmed",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "",
  },
  {
    id: "b7",
    date: ymd(10),
    time: "15:00–17:00",
    name: "中村 遼",
    guests: 2,
    aroma: "ウッディ",
    swim: "rental",
    total: 19000,
    status: "cancelled",
    visited: false,
    aromaChecked: false,
    swimChecked: false,
    memo: "キャンセル済",
  },
];
