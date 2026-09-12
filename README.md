# Macachette Sauna（仮称）

高級個室プライベートサウナのブランドLP・WEB予約・管理者CMS。

## ドキュメント

- [システム要件定義書](./docs/システム要件定義.md)
- [ディレクトリ構成・DB設計](./docs/ディレクトリ構成.md)
- DBマイグレーション: `supabase/migrations/20260910000000_initial_schema.sql`

## 技術スタック

Next.js (App Router) / Tailwind / shadcn/ui / Supabase / Square / Resend / GA4 / Vercel

## セットアップ

```bash
cp .env.example .env.local
# 値を記入
npm install
npm run dev
```

Supabase SQL Editor で `supabase/migrations/20260910000000_initial_schema.sql` を実行。

## 主なURL

| パス | 内容 |
|------|------|
| `/` | ブランドLP |
| `/booking` | 予約UI |
| `/events` | お知らせ |
| `/admin/login` | CMSログイン |
| `/admin` | ダッシュボード |

## 現状（P0〜P1骨格）

- LP / 予約UI（枠計算・料金計算）/ CMS画面骨格
- GA4 は `NEXT_PUBLIC_GA_ID` があるときのみ読込
- Square / Resend / Auth本接続は次フェーズ
