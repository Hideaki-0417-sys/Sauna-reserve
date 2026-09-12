import type { FacilitySettings, MenuItem, OptionItem } from "@/types/database";
import { REVENUE_SHARE_RATE } from "@/types/database";

export function calcExtraGuestFee(params: {
  guestCount: number;
  baseGuests: number;
  extraGuestPriceYen: number;
}) {
  const extraGuests = Math.max(0, params.guestCount - params.baseGuests);
  return {
    extraGuests,
    extraGuestFee: extraGuests * params.extraGuestPriceYen,
  };
}

export function calcBookingTotal(params: {
  settings: Pick<
    FacilitySettings,
    "base_price_yen" | "base_guests" | "extra_guest_price_yen"
  >;
  guestCount: number;
  options: Pick<OptionItem, "price_yen">[];
  menus: { item: Pick<MenuItem, "price_yen">; quantity: number }[];
}) {
  const { extraGuests, extraGuestFee } = calcExtraGuestFee({
    guestCount: params.guestCount,
    baseGuests: params.settings.base_guests,
    extraGuestPriceYen: params.settings.extra_guest_price_yen,
  });

  const sessionBase = params.settings.base_price_yen;
  const optionsAmount = params.options.reduce((s, o) => s + o.price_yen, 0);
  const menuAmount = params.menus.reduce(
    (s, m) => s + m.item.price_yen * m.quantity,
    0,
  );
  const total = sessionBase + extraGuestFee + optionsAmount + menuAmount;

  return {
    sessionBase,
    extraGuests,
    extraGuestFee,
    baseAmount: sessionBase + extraGuestFee,
    optionsAmount,
    menuAmount,
    total,
  };
}

export function calcRevenueShare(grossYen: number) {
  return Math.floor(grossYen * REVENUE_SHARE_RATE);
}

export function formatYen(value: number) {
  return new Intl.NumberFormat("ja-JP", {
    style: "currency",
    currency: "JPY",
    maximumFractionDigits: 0,
  }).format(value);
}
