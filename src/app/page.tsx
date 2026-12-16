import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { FlexibleImage } from "@/components/media/flexible-image";
import { buttonVariants } from "@/components/ui/button";
import { getLpMediaMap } from "@/lib/lp-media";
import { cn } from "@/lib/utils";
import { DEFAULT_FACILITY } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "sauna ENTO | 東京の高級個室プライベートサウナ",
  description:
    "sauna ENTO（サウナ エント）は東京・麻布十番の高級個室プライベートサウナ。カップルや、丁寧に過ごしたい大人のための完全予約制。1〜6名・120分。WEB事前予約・事前決済。",
  keywords: [
    "プライベートサウナ",
    "個室サウナ",
    "東京",
    "麻布十番",
    "カップル",
    "高級サウナ",
    "sauna ENTO",
    "エント",
  ],
  openGraph: {
    title: "sauna ENTO | 整うより、近づく。",
    description:
      "整うより、近づく。大切な人との距離を縮め、新しい出会いや繋がりを生み出す、麻布十番のプライベートサウナ。",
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
    title: "熱でほどける、サウナ室",
    body: "サウナ室は約90℃（仮）。ロウリュの蒸気とアロマの香り。汗と一緒に、日頃の遠慮も流れていく。サウナ室は最大3名。交代で入って、会話も自然と弾みます。",
  },
  {
    slot: "space-cold" as const,
    title: "水で目覚める、水風呂",
    body: "水風呂は約15℃（仮）。熱のあとの冷たさに、思わず声が漏れる。その一瞬を分かち合うことが、いちばんの近道です。",
  },
  {
    slot: "space-lounge" as const,
    title: "語り合う、ととのいの間",
    body: "深いソファに身を預けて、スパイスカレーとお酒を。整った身体で交わす言葉は、いつもより素直になります。",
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
    q: "sauna ENTOはどんな施設ですか？",
    a: "東京・麻布十番エリアの高級個室プライベートサウナです。サウナ室・水風呂・ととのいの間を、ご予約のお客様だけで独占できます。",
  },
  {
    q: "何名まで利用できますか？",
    a: "1名以上6名までのご利用を想定しています。カップルや親しい友人同士の少人数利用に適しています。",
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
    a: "WEBから事前予約・事前決済です。予約はログイン不要です。キャンセルは予約確認メールへの返信、または公式LINEからご連絡ください。キャンセルは2日前まで全額返金、前日・当日は100%ご負担となります。",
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
  { label: "定員", value: "1〜6名様" },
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
  area: "東京都港区麻布十番1丁目11-10 Across10 4階",
  nearest: "麻布十番駅 徒歩1分",
  hours: "8:00 – 翌5:00",
  mapEmbedSrc:
    "https://maps.google.com/maps?q=%E6%9D%B1%E4%BA%AC%E9%83%BD%E6%B8%AF%E5%8C%BA%E9%BA%BB%E5%B8%83%E5%8D%81%E7%95%AA1%E4%B8%81%E7%9B%AE11-10&t=&z=17&ie=UTF8&iwloc=&output=embed",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "HealthClub",
  name: "sauna ENTO",
  alternateName: "サウナ エント",
  description:
    "東京の高級個室プライベートサウナ。カップル・少人数向け。完全予約制。定員1〜6名、ご利用120分。WEB事前予約・事前決済。",
  url: "https://macachette.example",
  image: "/images/hero-sauna.png",
  address: {
    "@type": "PostalAddress",
    addressRegion: "東京都",
    addressLocality: "港区",
    streetAddress: "麻布十番1丁目11-10 Across10 4階",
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
    opens: "08:00",
    closes: "05:00",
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
  const media = await getLpMediaMap();
  const spaces = spaceMeta.map((s) => ({
    ...s,
    image: media[s.slot].url,
    alt: media[s.slot].alt,
  }));
  const hero = media.hero;
  const about = media.about;
  const access = media.access;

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
              プライベートサウナ · 東京・麻布十番
            </p>
            <h1 className="font-serif text-4xl font-medium leading-[1.12] tracking-wide text-[#f7f3ec] sm:text-5xl md:text-7xl">
              sauna
              <span className="mt-2 block text-2xl font-normal tracking-[0.16em] text-[#d8d0c4] sm:text-3xl md:text-4xl">
                ENTO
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
                整うより、近づく。
              </h2>
              <p className="mt-6 font-serif text-xl leading-relaxed text-[#e8e1d6] sm:text-2xl">
                汗をかくほど、飾れない。
                <br className="hidden sm:block" />
                だからこそ、人は本当の顔で笑い合える。
              </p>
              <p className="mt-6 text-sm leading-relaxed text-[#b5aea3] sm:mt-8">
                ただ身体を整えるだけではなく、大切な人との距離を縮め、
                新しい出会いや繋がりを生み出すプライベートサウナ。
                肩書きも、スマートフォンも置いて、熱と水と静けさの中で向き合う時間は、
                どんな食事会よりも、ふたりを近づけてくれます。
              </p>
              <div className="mt-10 border border-[#c4a574]/40 bg-[#1e1a16] px-6 py-8 text-center">
                <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
                  ENTOの名前の由来
                </p>
                <p className="mt-4 font-serif text-3xl leading-snug text-[#f7f3ec] sm:text-4xl">
                  縁（EN）<span className="mx-2 text-[#c4a574]">×</span>
                  Together（TO）
                </p>
                <p className="mt-3 font-serif text-xl tracking-[0.2em] text-[#c4a574]">
                  ＝ ENTO
                </p>
                <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-[#b5aea3]">
                  人と人との縁を大切にし、共に過ごす時間に価値を提供するという意味を込めています。
                  ここで生まれた縁が、あなたの日常を少しだけ豊かにしますように。
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="spaces" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">空間</p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              縁が深まる、三つの空間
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


        <section id="plans" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">
              THREE EXPERIENCES
            </p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              3つの楽しみ方
            </h2>
            <div className="mt-8 grid gap-6 sm:mt-12 md:grid-cols-3">
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
                  01 / PRIVATE
                </p>
                <h3 className="mt-3 font-serif text-xl text-[#f7f3ec]">
                  通常貸切
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
                  大切な人と過ごす、誰にも邪魔されない時間。
                </p>
                <p className="mt-5 text-sm text-[#d8d0c4]">
                  120分 2名合計 ¥18,000〜（1名あたり ¥9,000〜）
                </p>
                <Link href="/booking" className={`${ctaOutline} mt-6 w-full justify-center`}>
                  貸切予約へ
                </Link>
              </article>
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
                  02 / EVENT
                </p>
                <h3 className="mt-3 font-serif text-xl text-[#f7f3ec]">
                  サウナイベント
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
                  ひとりでも楽しめる、新しい縁との出会い。
                </p>
                <p className="mt-5 text-sm text-[#d8d0c4]">¥5,500〜 / 人</p>
                <Link href="/events" className={`${ctaOutline} mt-6 w-full justify-center`}>
                  イベントを見る
                </Link>
              </article>
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <p className="text-[10px] tracking-[0.2em] text-[#c4a574]">
                  03 / BUSINESS
                </p>
                <h3 className="mt-3 font-serif text-xl text-[#f7f3ec]">
                  法人・主催者貸切
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">
                  いつもの交流を、記憶に残る体験へ。
                </p>
                <p className="mt-5 text-sm text-[#d8d0c4]">
                  個別プランのご提案
                </p>
                <Link href="/contact" className={`${ctaOutline} mt-6 w-full justify-center`}>
                  貸切のご相談
                </Link>
              </article>
            </div>
            <p className="mt-6 text-xs text-[#8a8175]">
              ※ 料金は仮の金額です。正式な料金は予約手続きの中でご確認ください。
            </p>
          </div>
        </section>

        <section id="business" className="border-t border-white/10 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[10px] tracking-[0.28em] text-[#c4a574]">BUSINESS / COMMUNITY</p>
            <h2 className="mt-3 font-serif text-2xl text-[#f7f3ec] sm:text-3xl md:text-4xl">
              法人・コミュニティの「ホーム」として
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#b5aea3]">
              麻布十番の貸切サウナを、毎月4回、決まった時間に。経営者会、社内1on1、コミュニティの定例会、撮影まで。
              参加費の設定は主催者次第。カレーとお酒で、会議室では出ない話が生まれます。
            </p>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <h3 className="font-serif text-xl text-[#f7f3ec]">月額プラン</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">月1〜4回・2時間半・最大6名。翌月の希望日時は前月25日までに提出。まずは1か月からお試しできます。</p>
                <p className="mt-5 text-sm text-[#d8d0c4]">月1回 平日昼 ¥30,000〜／平日夜 ¥40,000〜<br />月4回 平日昼 ¥100,000〜／平日夜 ¥140,000〜</p>
              </article>
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <h3 className="font-serif text-xl text-[#f7f3ec]">単発貸切</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">役員会、採用・内定者懇親、体験会、記念日の貸切に。</p>
                <p className="mt-5 text-sm text-[#d8d0c4]">平日昼 ¥30,000〜 / 2時間半<br />平日夜 ¥40,000〜 / 2時間半</p>
              </article>
              <article className="border border-white/10 bg-[#1e1a16] p-6">
                <h3 className="font-serif text-xl text-[#f7f3ec]">福利厚生チケット</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#b5aea3]">社員が家族や友達と使える、譲渡可のチケットです。</p>
                <p className="mt-5 text-sm text-[#d8d0c4]">内容はご相談ください</p>
              </article>
            </div>
            <p className="mt-6 text-xs text-[#8a8175]">※ カレー・ドリンクは別途1名¥1,500〜。空き枠は先着順です。</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link href="/contact" className={`${ctaOutline} justify-center`}>
                月額プランの相談はこちら
              </Link>
              <a href="/docs/business-proposal.pdf" target="_blank" rel="noreferrer" className={`${ctaOutline} justify-center`}>
                提案資料を見る（PDF）
              </a>
            </div>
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
                距離が縮まる、120分
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#b5aea3]">
                完全個室・完全予約制。1名の贅沢なひとり時間にも、大切な人との貸切にも、
                イベントでの新しい出会いにも。サウナのあとは、名物のスパイスカレーで
                ほっと一息。ENTOの時間は、帰る頃には少しだけ誰かと近づいている時間です。
              </p>
              <ul className="mt-6 space-y-3 text-sm text-[#d2cbc0]">
                <li>・ アメニティ・タオルをご用意</li>
                <li>・ アロマは3種からお選びいただけます</li>
                <li>・ 水着はご持参、またはレンタル</li>
                <li>・ サウナ後のスパイスカレーとお酒をご用意（現地払い）</li>
              </ul>
            </div>
          </div>
        </section>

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
                    title="sauna ENTO 地図"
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
