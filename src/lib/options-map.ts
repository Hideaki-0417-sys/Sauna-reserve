import type { ExperienceOption } from "@/lib/booking/experience-options";

type OptionRow = {
  id: string;
  name: string;
  description: string | null;
  price_yen: number;
  category: string;
  is_active: boolean;
  sort_order: number;
  meta?: Record<string, unknown> | null;
};

export function dbCategoryToUi(category: string): "アロマ" | "水着" {
  return category === "rental" ? "水着" : "アロマ";
}

export function uiCategoryToDb(category: string): "aroma" | "rental" {
  return category === "水着" ? "rental" : "aroma";
}

export function rowToExperience(row: OptionRow): ExperienceOption {
  const meta = (row.meta || {}) as Record<string, unknown>;
  const uiCat = dbCategoryToUi(row.category);
  return {
    id: row.id,
    name: row.name,
    category: uiCat,
    price_yen: row.price_yen,
    is_active: row.is_active,
    description: row.description || "",
    tagline: typeof meta.tagline === "string" ? meta.tagline : "",
    notes: typeof meta.notes === "string" ? meta.notes : "",
    image: typeof meta.image === "string" ? meta.image : "",
    swim_kind:
      uiCat === "水着"
        ? ((meta.swim_kind as "rental" | null | undefined) ?? "rental")
        : null,
  };
}

export function experienceToDbPayload(opt: ExperienceOption, sortOrder: number) {
  const category = uiCategoryToDb(opt.category);
  return {
    name: opt.name.trim(),
    description: (opt.description || "").trim() || null,
    price_yen: Number(opt.price_yen) || 0,
    category,
    is_active: opt.is_active !== false,
    sort_order: sortOrder,
    meta: {
      tagline: opt.tagline || "",
      notes: opt.notes || "",
      image: opt.image || "",
      swim_kind: category === "rental" ? "rental" : null,
    },
    updated_at: new Date().toISOString(),
  };
}
