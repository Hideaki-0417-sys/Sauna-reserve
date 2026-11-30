"use client";

import { useState } from "react";
import { parseAirpayPaymentUrl } from "@/lib/airpay-url";

export function AirpayPayButton({ url }: { url: string }) {
  const [opened, setOpened] = useState(false);
  const safe = parseAirpayPaymentUrl(url).url;
  if (!safe) return null;

  return (
    <div className="mt-4 border-t border-white/10 px-4 py-4">
      <a
        href={safe}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => setOpened(true)}
        className="inline-flex w-full items-center justify-center bg-[#c4a574] px-4 py-3 text-center text-[11px] tracking-[0.14em] text-[#161410] hover:bg-[#d4b884]"
      >
        クレジットカードで決済する（Airペイ）
      </a>
      {opened ? (
        <p className="mt-3 text-xs leading-relaxed text-[#d2cbc0]" role="status">
          別タブでAirペイの決済画面を開きました。お支払い完了後、この画面に戻って手続きを完了してください（または事業者からの確認をお待ちください）。
        </p>
      ) : null}
    </div>
  );
}
