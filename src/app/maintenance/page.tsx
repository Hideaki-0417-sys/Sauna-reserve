import Link from "next/link";
import { getMaintenanceStatus } from "@/lib/maintenance";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const { message } = await getMaintenanceStatus();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0c0b09] px-6 text-center">
      <p className="text-[10px] tracking-[0.35em] text-[#c4a574]">
        MACACHETTE SAUNA
      </p>
      <h1 className="mt-6 font-serif text-4xl text-[#f7f3ec] sm:text-5xl">
        メンテナンス中
      </h1>
      <p className="mt-5 max-w-md text-sm leading-relaxed text-[#b5aea3]">
        {message?.trim() ||
          "ただいまメンテナンスのため、一時的にご利用いただけません。しばらくしてから再度アクセスしてください。"}
      </p>
      <p className="mt-10 text-xs text-[#6f675e]">
        スタッフの方は{" "}
        <Link href="/admin/login" className="text-[#c4a574] hover:underline">
          CMSログイン
        </Link>
        へ
      </p>
    </main>
  );
}
