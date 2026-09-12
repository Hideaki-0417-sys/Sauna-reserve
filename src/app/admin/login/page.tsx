import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0a] px-6">
      <div className="w-full max-w-sm border border-white/10 bg-[#121212] p-8">
        <p className="font-serif text-2xl tracking-widest text-white">
          MACACHETTE
        </p>
        <p className="mt-2 text-xs text-white/45">管理者ログイン</p>
        <form className="mt-8 space-y-4">
          <div>
            <Label htmlFor="email">メール</Label>
            <Input
              id="email"
              type="email"
              className="mt-2 rounded-none border-white/20 bg-black/40"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <Label htmlFor="password">パスワード</Label>
            <Input
              id="password"
              type="password"
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
          <Link
            href="/admin"
            className={cn(
              buttonVariants(),
              "flex w-full justify-center rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]",
            )}
          >
            ログイン（デモ）
          </Link>
        </form>
        <p className="mt-6 text-[11px] leading-relaxed text-white/35">
          Supabase Auth 接続後、ロール（system_admin / facility_manager /
          system_user）に応じてサイドバーが切り替わります。
        </p>
      </div>
    </div>
  );
}
