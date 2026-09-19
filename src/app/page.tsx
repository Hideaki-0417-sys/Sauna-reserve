import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { FlexibleImage } from "@/components/media/flexible-image";
import { buttonVariants } from "@/components/ui/button";
import { getLpMediaMap } from "@/lib/lp-media";
import { listActiveMenuItems } from "@/lib/menu-public";
import { formatYen } from "@/lib/booking/pricing";
import { cn } from "@/lib/utils";
import { DEFAULT_FACILITY } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Macachette Sauna | 東京の高級個室プライベートサウナ",
  description:
    "Macachette Sauna（マカシェット サウナ）は東京・神宮前の高級個室プライベートサウナ。カップルや、丁寧に過ごしたい大人のための完全予約制。2〜4名・120分。WEB事前予約・事前決済。",
  keywords: [
    "プライベートサウナ",
    "個室サウナ",
    "東京",
    "神宮前",
    "カップル",
    "高級サウナ",
    "Macachette",
    "マカシェット",
  ],
  openGraph: {
    title: "Macachette Sauna | 都会の静寂を、独占する。",
    description:
      "高級個室プライベートサウナ。完全予約制で、ふたりの時間を静かに独占する。",
    locale: "ja_JP",
    type: "website",
    images: [{ url: "/images/hero-sauna.png", width: 1200, height: 675 }],
  },
  alternates: {
    canonical: "/",
  },
};

const spaceMeta = [
  {
    slot: "space-sauna" as const,
    title: "聖域のサウナ室",
    body: "厳選ストーンとアロマ。ロウリュの香りが、深淵へと誘う。",
  },
  {
    slot: "space-cold" as const,
    title: "深淵の水風呂",
    body: "広々とした大理石調の水風呂。静寂の中、肌が目覚める瞬間。",
  },
  {
    slot: "space-lounge" as const,
    title: "ととのいの間",
    body: "深いソファと計算された調光。余韻を味わうラウンジ。",
  },
];

const flow = [
  {
    step: "01",
    title: "ご予約",
    body: "日時・人数・アロマ・水着をご選択のうえ、事前決済でご予約ください。",
  },
  {
    step: "02",
    title: "ご来館",
    body: "ご予約内容に沿ってお越しください。スタッフがお出迎えします。",
  },
  {
    step: "03",
    title: "独占する時間",
    body: "サウナ・水風呂・ととのいの間を、お客様だけでお使いいただけます。",
  },
  {
    step: "04",
    title: "余韻とともに",
    body: "アメニティと静かな空間で、日常へ戻る前の余白をお楽しみください。",
  },
];

const faqs = [
  {
    q: "Macachette Saunaはどんな施設ですか？",
    a: "東京・神宮前エリアの高級個室プライベートサウナです。サウナ室・水風呂・ととのいの間を、ご予約のお客様だけで独占できます。",
  },
  {
    q: "何名まで利用できますか？",
    a: "2名以上4名までのご利用を想定しています。カップルや親しい友人同士の少人数利用に適しています。",
  },
  {
    q: "利用時間はどのくらいですか？",
    a: "ご利用は120分です。施設の清掃準備のため、枠管理上は前後の余裕を含めて運用しています。",
  },
  {
    q: "水着は必要ですか？",
    a: "はい。水着の着用をお願いしております。ご持参いただくか、施設のレンタルをご利用ください。",
  },
  {
    q: "予約方法とキャンセルは？",
    a: "WEBから事前予約・事前決済です。ログイン後「予約確認」から内容の確認・キャンセルができます。キャンセルは2日前まで全額返金、前日・当日は100%ご負担となります。",
  },
  {
    q: "空き枠はいつ確定しますか？",
    a: "内容確認画面に進んだ時点で約10分間の仮押さえが入ります。その間に他の方は同じ枠を取れません。お支払いが完了しない場合、仮押さえは自動解除されます。",
  },
  {
    q: "どんな人向けですか？",
    a: "日常から離れたいカップルや、自分への投資を大切にする大人のお客様に向けた空間です。",
  },
];

/** SEO/AIO用の事実情報。UIは1行の細字で控えめに表示 */
const FACILITY_FACTS = [
  { label: "施設タイプ", value: "高級個室プライベートサウナ" },
  { label: "定員", value: "2〜4名様" },
  { label: "ご利用時間", value: "120分 / 回" },
  { label: "予約", value: "WEB事前予約・事前決済" },
];

const ctaPrimary = cn(
  buttonVariants(),
  "inline-flex rounded-none bg-[#c4a574] px-6 py-5 text-xs tracking-[0.18em] text-[#161410] hover:bg-[#d4b884] sm:px-8 sm:py-6",
);

const ctaOutline = cn(
  buttonVariants({ variant: "outline" }),
  "inline-flex rounded-none border-white/25 bg-transparent px-6 py-5 text-xs tracking-[0.18em] text-[#f0ebe3] hover:bg-white/5 sm:px-8 sm:py-6",
);

const FACILITY_ADDRESS = {
  area: "東京都渋谷区神宮前",
  nearest: "表参道 / 明治神宮前",
  hours: "07:30 – 24:30",
  mapEmbedSrc:
    "https://maps.google.com/maps?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%8B%E8%B0%B7%E5%8C%BA%E7%A5%9E%E5%AE%AE%E5%89%8D&t=&z=15&ie=UTF8&iwloc=&output=embed",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "HealthClub",
  name: "Macachette Sauna",
  alternateName: "マカシェット サウナ",
  description:
    "東京の高級個室プライベートサウナ。カップル・少人数向け。完全予約制。定員2〜4名、ご利用120分。WEB事前予約・事前決済。",
  url: "https://macachette.example",
  image: "/images/hero-sauna.png",
  address: {
    "@type": "PostalAddress",
    addressRegion: "東京都",
    addressLocality: "渋谷区",
    streetAddress: "神宮前",
    addressCountry: "JP",
  },
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
    opens: "07:30",
    closes: "24:30",
  },
  priceRange: "¥¥¥",
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default async function HomePage() {
  const [media, menuItems] = await Promise.all([
    getLpMediaMap(),
    listActiveMenuItems(),
  ]);
  const spaces = spaceMeta.map((s) => ({
    ...s,
    image: media[s.slot].url,
    alt: media[s.slot].alt,
  }));
  const hero = media.hero;
  const about = media.about;
  const access = media.access;
  const drinks = menuItems.filter((m) => m.category === "drink");
  const foods = menuItems.filter((m) => m.category === "food");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <SiteHeader />
      <main className="bg-[#161410] text-[#f0ebe3]">
        <section className="relative flex min-h-[88svh] items-end overflow-hidden sm:min-h-[92svh]">
          <FlexibleImage
            src={hero.url}
            alt={hero.alt}
            fill
            priority
            className="object-cover"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161410] via-[#161410]/70 to-black/30" />
          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-14 pt-28 sm:px-6 sm:pb-20 sm:pt-32">
            <p className="mb-3 text-[10px] tracking-[0.3em] text-[#c4a574] sm:mb-4 sm:text-[11px]">
              プライベートサウナ · 東京・神宮前
            </p>
            <h1 className="font-serif text-4xl font-medium leading-[1.12] tracking-wide text-[#f7f3ec] sm:text-5xl md:text-7xl">
              Macachette
              <span className="mt-2 block text-2xl font-normal tracking-[0.16em] text-[#d8d0c4] sm:text-3xl md:text-4xl">
                Sauna
              </span>
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-relaxed text-[#d2cbc0] sm:mt-8 sm:text-base">
              {DEFAULT_FACILITY.tagline}
              <br />
              高級個室で、サウナも水風呂もととのいの間も、すべてを独占する。
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-4">
              <Link href="/booking" className={ctaPrimary}>
                ご予約はこちら
              </Link>
              <Link href="/#spaces" className={ctaOutline}>
                空間を見る
              </Link>
            </div>
          </div>
        </section>

        <section
          id="concept"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
        >
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
            <div className="relative aspect-[4/3] overflow-hidden border border-white/10">
              <FlexibleImage
                src={about.url}
                alt={about.alt}
                fill
                className="object-cover"
                sizes="(max-width:768px) 100vw, 50vw"
              />
            </div>
            <div className="text-center md:text-left">
              <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
                コンセプト
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl">
                静寂を、独占する
              </h2>
              <p className="mt-6 font-serif text-xl leading-relaxed text-[#e8e1d6] sm:text-2xl">
                細部までこだわり抜いたホスピタリティと、
                <br className="hidden sm:block" />
                「日常を脱ぎ捨てる」という体験そのもの。
              </p>
              <p className="mt-6 text-sm leading-relaxed text-[#b5aea3] sm:mt-8">
                Macachette Sauna（マカシェット
                サウナ）は、都心にひっそりと佇む高級個室プライベートサウナです。
                カップルや、自分の時間を丁寧に過ごしたい方に向けて、
                完全予約制の静かな空間をご用意しています。
              </p>
            </div>
          </div>
        </section>

        <section id="spaces" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">空間</p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              三つの聖域
            </h2>
            <div className="mt-8 grid gap-6 sm:mt-12 md:grid-cols-3">
              {spaces.map((s) => (
                <article
                  key={s.title}
                  className="overflow-hidden border border-white/10 bg-[#1e1a16]"
                >
                  <div className="relative aspect-[4/3]">
                    <FlexibleImage
                      src={s.image}
                      alt={s.alt}
                      fill
                      className="object-cover"
                      sizes="(max-width:768px) 100vw, 33vw"
                    />
                  </div>
                  <div className="p-5 sm:p-6">
                    <h3 className="font-serif text-lg text-[#f7f3ec] sm:text-xl">
                      {s.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
                      {s.body}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="flow"
          className="border-t border-white/10 bg-[#1a1714] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              ご利用の流れ
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              予約から余韻まで
            </h2>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {flow.map((f) => (
                <li
                  key={f.step}
                  className="border border-white/10 bg-[#221e1a] p-5"
                >
                  <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
                    {f.step}
                  </p>
                  <h3 className="mt-2 font-serif text-lg text-[#f7f3ec]">
                    {f.title}
                  </h3>
                  <p className="mt-3 text-xs leading-relaxed text-[#b5aea3] sm:text-sm">
                    {f.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="experience" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 md:grid md:grid-cols-2 md:items-center md:gap-12">
            <div className="relative aspect-[4/3] overflow-hidden border border-white/10">
              <FlexibleImage
                src={about.url}
                alt={about.alt}
                fill
                className="object-cover"
                sizes="(max-width:768px) 100vw, 50vw"
              />
            </div>
            <div className="mt-8 md:mt-0">
              <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">体験</p>
              <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
                ふたりのための、静かな時間
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#b5aea3]">
                完全個室・完全予約制。サウナ、水風呂、ととのいの間まで、
                すべてを2〜4名様で独占できます。料金の詳細は、ご予約手続きの中でご確認ください。
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#d2cbc0]">
                <li>・ アメニティ・タオルをご用意</li>
                <li>・ アロマは3種からお選びいただけます</li>
                <li>・ 水着はご持参、またはレンタル</li>
                <li>・ フード・ドリンクは現地にてご注文（現地払い）</li>
              </ul>
            </div>
          </div>
        </section>

        {menuItems.length > 0 ? (
          <section
            id="menu"
            className="border-t border-white/10 bg-[#1a1714] py-16 sm:py-24"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
                MENU
              </p>
              <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
                フード・ドリンク
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#b5aea3]">
                ご来館時にその場でご注文いただけます。予約は不要で、お支払いは現地払いです。
              </p>

              {drinks.length > 0 ? (
                <div className="mt-10">
                  <h3 className="text-xs tracking-[0.2em] text-[#c4a574]/90">
                    ドリンク
                  </h3>
                  <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {drinks.map((item) => (
                      <li
                        key={item.id}
                        className="overflow-hidden border border-white/10 bg-[#161410]"
                      >
                        <div className="relative aspect-[4/3] bg-black/40">
                          {item.image_url ? (
                            <FlexibleImage
                              src={item.image_url}
                              alt={item.name}
                              fill
                              className="object-cover"
                              sizes="(max-width:640px) 100vw, 33vw"
                            />
                          ) : null}
                        </div>
                        <div className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <p className="text-sm text-[#f0ebe3]">{item.name}</p>
                            {item.description ? (
                              <p className="mt-1 text-xs text-[#8a8175]">
                                {item.description}
                              </p>
                            ) : null}
                          </div>
                          <p className="shrink-0 font-serif text-sm text-[#d2cbc0]">
                            {item.price_yen === 0
                              ? "サービス"
                              : formatYen(item.price_yen)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {foods.length > 0 ? (
                <div className="mt-12">
                  <h3 className="text-xs tracking-[0.2em] text-[#c4a574]/90">
                    フード
                  </h3>
                  <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {foods.map((item) => (
                      <li
                        key={item.id}
                        className="overflow-hidden border border-white/10 bg-[#161410]"
                      >
                        <div className="relative aspect-[4/3] bg-black/40">
                          {item.image_url ? (
                            <FlexibleImage
                              src={item.image_url}
                              alt={item.name}
                              fill
                              className="object-cover"
                              sizes="(max-width:640px) 100vw, 33vw"
                            />
                          ) : null}
                        </div>
                        <div className="flex items-start justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <p className="text-sm text-[#f0ebe3]">{item.name}</p>
                            {item.description ? (
                              <p className="mt-1 text-xs text-[#8a8175]">
                                {item.description}
                              </p>
                            ) : null}
                          </div>
                          <p className="shrink-0 font-serif text-sm text-[#d2cbc0]">
                            {item.price_yen === 0
                              ? "サービス"
                              : formatYen(item.price_yen)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* SEO facts — compact, low visual weight */}
        <section
          id="facility-facts"
          aria-label="施設概要"
          className="border-y border-white/10 bg-[#1a1714]"
        >
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
            <dl className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-0 sm:gap-y-2">
              {FACILITY_FACTS.map((item, i) => (
                <div
                  key={item.label}
                  className="flex items-baseline gap-2 text-[11px] leading-relaxed sm:text-xs"
                >
                  {i > 0 ? (
                    <span
                      className="mr-3 hidden text-white/20 sm:inline"
                      aria-hidden
                    >
                      ·
                    </span>
                  ) : null}
                  <dt className="text-[#8a8175]">{item.label}</dt>
                  <dd className="text-[#d2cbc0]">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="access" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              アクセス
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              場所
            </h2>
            <div className="mt-8 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
              <div className="space-y-5 text-sm text-[#b5aea3]">
                <p className="font-serif text-xl text-[#f7f3ec]">
                  {FACILITY_ADDRESS.area}
                </p>
                <p className="text-xs leading-relaxed text-[#8a8175]">
                  {FACILITY_ADDRESS.nearest}
                  <br />
                  営業 {FACILITY_ADDRESS.hours}
                </p>
                <p className="text-xs leading-relaxed text-[#8a8175]">
                  ご不明点はお問い合わせフォームよりご連絡ください。
                </p>
                <Link
                  href="/contact"
                  className="inline-flex text-xs tracking-widest text-[#c4a574] underline-offset-4 hover:underline"
                >
                  お問い合わせへ
                </Link>
              </div>
              <div className="overflow-hidden border border-white/10 bg-[#1e1a16]">
                {access.url ? (
                  <div className="relative aspect-[4/3] w-full border-b border-white/10 sm:aspect-[16/10]">
                    <FlexibleImage
                      src={access.url}
                      alt={access.alt}
                      fill
                      className="object-cover"
                      sizes="(max-width:1024px) 100vw, 55vw"
                    />
                  </div>
                ) : null}
                <div className="aspect-[4/3] w-full sm:aspect-[16/10]">
                  <iframe
                    title="Macachette Sauna 地図"
                    src={FACILITY_ADDRESS.mapEmbedSrc}
                    className="h-full w-full border-0 opacity-90"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="border-t border-white/10 bg-[#1a1714] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              よくある質問
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl">
              FAQ
            </h2>
            <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="cursor-pointer list-none pr-6 text-sm font-medium text-[#f0ebe3] marker:content-none [&::-webkit-details-marker]:hidden">
                    {f.q}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
                    {f.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              静寂は、限られた方に。
            </h2>
            <p className="mt-5 text-sm text-[#b5aea3] sm:mt-6">
              完全予約制のため、お席には限りがございます。
            </p>
            <Link href="/booking" className={cn(ctaPrimary, "mt-8 sm:mt-10")}>
              ご予約へ進む
            </Link>
            <p className="mt-8">
              <Link
                href="/events"
                className="text-xs tracking-widest text-[#c4a574] underline-offset-4 hover:underline"
              >
                お知らせを見る
              </Link>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
