import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatYen } from "@/lib/booking/pricing";

const DEMO_ROWS = [
  {
    time: "18:00–20:00",
    name: "山田 花子",
    guests: 2,
    options: "アロマ（フローラル）, 水着レンタル",
    total: 19000,
  },
  {
    time: "15:00–17:00",
    name: "佐藤 一郎",
    guests: 2,
    options: "アロマ（ウッディ）",
    total: 18000,
  },
];

export default function AdminBookingsPage() {
  return (
    <div>
      <h1 className="font-serif text-3xl text-white">予約一覧</h1>
      <p className="mt-2 text-sm text-white/45">
        現場スタッフ（system_user）は当日分のみ表示されます。
      </p>
      <div className="mt-8 border border-white/10">
        <Table>
          <TableHeader>
            <TableRow className="border-white/10 hover:bg-transparent">
              <TableHead className="text-white/50">時間</TableHead>
              <TableHead className="text-white/50">お名前</TableHead>
              <TableHead className="text-white/50">人数</TableHead>
              <TableHead className="text-white/50">オプション</TableHead>
              <TableHead className="text-right text-white/50">金額</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {DEMO_ROWS.map((r) => (
              <TableRow key={r.time + r.name} className="border-white/10">
                <TableCell>{r.time}</TableCell>
                <TableCell>{r.name}</TableCell>
                <TableCell>{r.guests}</TableCell>
                <TableCell className="text-white/60">{r.options}</TableCell>
                <TableCell className="text-right">
                  {formatYen(r.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
