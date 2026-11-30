import { parseAirpayPaymentUrl } from "@/lib/airpay-url";

export type AirpayAmountLink = {
  amountYen: number;
  url: string;
};

export function parseAirpayAmountLinks(raw: unknown): {
  links: AirpayAmountLink[];
  error?: string;
} {
  if (raw == null || raw === "") return { links: [] };

  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return { links: [], error: "決済リンクの形式が不正です。" };
    }
  }
  if (!Array.isArray(value)) {
    return { links: [], error: "決済リンクの形式が不正です。" };
  }

  const links: AirpayAmountLink[] = [];
  const seen = new Set<number>();
  for (const row of value) {
    const record = row as { amountYen?: unknown; amount_yen?: unknown; url?: unknown };
    const amount = Math.floor(Number(record?.amountYen ?? record?.amount_yen));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { links: [], error: "決済リンクの金額は1円以上の整数で入力してください。" };
    }
    if (seen.has(amount)) {
      return { links: [], error: `同じ金額（${amount.toLocaleString("ja-JP")}円）の決済リンクが重複しています。` };
    }
    const parsed = parseAirpayPaymentUrl(record?.url);
    if (!parsed.url) {
      return {
        links: [],
        error: parsed.error || "Airペイの決済URLは https:// で始まる形式で入力してください。",
      };
    }
    seen.add(amount);
    links.push({ amountYen: amount, url: parsed.url });
  }

  return { links };
}

export function findAirpayLink(links: AirpayAmountLink[], amountYen: number) {
  const amount = Math.floor(Number(amountYen) || 0);
  return links.find((link) => link.amountYen === amount)?.url || null;
}
