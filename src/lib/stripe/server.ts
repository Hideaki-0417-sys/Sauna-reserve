import Stripe from "stripe";

/**
 * Stripe サーバークライアント。
 * 環境変数:
 * - STRIPE_SECRET_KEY: シークレットキー（サーバー専用）
 * - NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 公開可能キー（クライアント用）
 * - STRIPE_WEBHOOK_SECRET: Webhook 署名シークレット
 * 未設定の場合は null を返し、呼び出し側は Airペイ導線へフォールバックする。
 */
export function getStripe(): Stripe | null {
  const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!secretKey) return null;
  return new Stripe(secretKey);
}

export function isStripeConfigured(): boolean {
  return Boolean(
    (process.env.STRIPE_SECRET_KEY || "").trim() &&
      (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "").trim(),
  );
}
