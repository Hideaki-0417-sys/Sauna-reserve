import type { Metadata } from "next";
import { Cormorant_Garamond, Noto_Sans_JP } from "next/font/google";
import { GoogleAnalytics } from "@/components/analytics/ga";
import { MaintenanceRedirect } from "@/components/maintenance/maintenance-redirect";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const sans = Noto_Sans_JP({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "Macachette Sauna | 東京の高級個室プライベートサウナ",
    template: "%s | Macachette Sauna",
  },
  description:
    "Macachette Sauna（マカシェット サウナ）は東京の高級個室プライベートサウナ。カップルや、丁寧に過ごしたい大人のための完全予約制。2〜4名で空間を独占。",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${display.variable} ${sans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[#161410] font-sans text-[#f0ebe3]">
        <GoogleAnalytics />
        <MaintenanceRedirect />
        {children}
      </body>
    </html>
  );
}
