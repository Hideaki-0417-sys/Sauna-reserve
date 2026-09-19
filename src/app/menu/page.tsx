import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/layout/site-chrome";
import { FlexibleImage } from "@/components/media/flexible-image";
import { formatYen } from "@/lib/booking/pricing";
import { listActiveMenuItems } from "@/lib/menu-public";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const items = await listActiveMenuItems();
  const drinks = items.filter((m) => m.category === "drink");
  const foods = items.filter((m) => m.category === "food");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
        <p className="text-[11px] tracking-[0.3em] text-[#c4a574]/80">MENU</p>
        <h1 className="mt-3 font-serif text-4xl text-white">
          フード・ドリンク
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/50">
          ご来館時にその場でご注文いただけます。予約は不要で、お支払いは現地払いです。
        </p>

        {items.length === 0 ? (
          <p className="mt-12 border border-white/10 px-5 py-10 text-center text-sm text-white/40">
            現在メニューの準備中です。
          </p>
        ) : (
          <>
            {drinks.length > 0 ? (
              <section className="mt-12">
                <h2 className="text-xs tracking-[0.2em] text-[#c4a574]/90">
                  ドリンク
                </h2>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {drinks.map((item) => (
                    <li
                      key={item.id}
                      className="overflow-hidden border border-white/10 bg-[#1a1714]"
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
              </section>
            ) : null}

            {foods.length > 0 ? (
              <section className="mt-14">
                <h2 className="text-xs tracking-[0.2em] text-[#c4a574]/90">
                  フード
                </h2>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {foods.map((item) => (
                    <li
                      key={item.id}
                      className="overflow-hidden border border-white/10 bg-[#1a1714]"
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
              </section>
            ) : null}
          </>
        )}

        <p className="mt-16 text-center">
          <Link
            href="/booking"
            className="text-xs tracking-widest text-[#c4a574] underline-offset-4 hover:underline"
          >
            サウナのご予約はこちら
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
