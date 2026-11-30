"use client";

import { useCallback, useEffect, useState } from "react";
import { FacilityOwnerGate } from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  EVENT_TIME_OPTIONS,
  combineTokyoDateAndTime,
  formatEventPrice,
  toTokyoDate,
  toTokyoTime,
} from "@/lib/booking/event-checkout";
import {
  recurrenceSummary,
  resolveRecurrenceFields,
} from "@/lib/booking/event-recurrence";
import { formatPostDate, slugifyTitle, type PostRow } from "@/lib/posts";
import { DEFAULT_FACILITY } from "@/types/database";

const emptyDraft = (): Omit<PostRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
  recurrenceMode: "until" | "count";
} => ({
  slug: "",
  title: "",
  excerpt: "",
  body_markdown: "",
  cover_image_url: "",
  is_published: false,
  published_at: null,
  booking_enabled: false,
  booking_note: "",
  booking_start_at: null,
  booking_guests: 4,
  booking_price_yen: DEFAULT_FACILITY.base_price_yen,
  booking_recurring: false,
  booking_recurrence_until: "",
  booking_recurrence_count: 8,
  recurrenceMode: "until",
});

function PostsBody() {
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState(emptyDraft());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/posts");
      const json = (await res.json()) as {
        posts?: PostRow[];
        error?: string;
        warning?: string;
      };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        setPosts([]);
        return;
      }
      setPosts(json.posts || []);
      if (json.warning) setNotice(json.warning);
    } catch {
      setError("読み込みに失敗しました。");
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startNew() {
    setEditingId("new");
    setDraft(emptyDraft());
  }

  function startEdit(post: PostRow) {
    setEditingId(post.id);
    setDraft({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt || "",
      body_markdown: post.body_markdown || "",
      cover_image_url: post.cover_image_url || "",
      is_published: post.is_published,
      published_at: post.published_at,
      booking_enabled: Boolean(post.booking_enabled),
      booking_note: post.booking_note || "",
      booking_start_at: post.booking_start_at || null,
      booking_guests: post.booking_guests || 4,
      booking_price_yen:
        post.booking_price_yen ?? DEFAULT_FACILITY.base_price_yen,
      booking_recurring: Boolean(post.booking_recurring),
      booking_recurrence_until: (post.booking_recurrence_until || "").slice(0, 10),
      booking_recurrence_count: post.booking_recurrence_count || 8,
      recurrenceMode: post.booking_recurrence_count ? "count" : "until",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyDraft());
  }

  async function save() {
    const title = draft.title.trim();
    if (!title) {
      setError("タイトルを入力してください。");
      return;
    }
    if (draft.booking_enabled && !draft.booking_start_at) {
      setError("予約導線を使う場合は、イベント日時を設定してください。");
      return;
    }
    if (
      draft.booking_enabled &&
      (draft.booking_price_yen == null || Number(draft.booking_price_yen) < 0)
    ) {
      setError("イベント料金を入力してください。");
      return;
    }
    const recurrence = resolveRecurrenceFields({
      bookingEnabled: Boolean(draft.booking_enabled),
      bookingStartAt: draft.booking_start_at || null,
      recurring: Boolean(draft.booking_recurring),
      until:
        draft.recurrenceMode === "until"
          ? draft.booking_recurrence_until || null
          : null,
      count:
        draft.recurrenceMode === "count"
          ? Number(draft.booking_recurrence_count) || null
          : null,
    });
    if ("error" in recurrence) {
      setError(recurrence.error);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        title,
        slug: (draft.slug || slugifyTitle(title)).trim(),
        excerpt: draft.excerpt || "",
        body_markdown: draft.body_markdown || "",
        cover_image_url: draft.cover_image_url || "",
        is_published: draft.is_published,
        booking_enabled: Boolean(draft.booking_enabled),
        booking_note: draft.booking_note || "",
        booking_start_at: draft.booking_start_at || null,
        booking_guests: Math.max(1, Number(draft.booking_guests) || 4),
        booking_price_yen: Math.max(
          0,
          Number(draft.booking_price_yen) || DEFAULT_FACILITY.base_price_yen,
        ),
        ...recurrence,
      };

      const res =
        editingId === "new"
          ? await fetch("/api/admin/posts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          : await fetch(`/api/admin/posts/${editingId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "保存に失敗しました。");
        return;
      }
      cancelEdit();
      await load();
    } catch {
      setError("保存に失敗しました。");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("この投稿を削除しますか？公開ページからも消えます。")) {
      return;
    }
    setError("");
    const res = await fetch(`/api/admin/posts/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error || "削除に失敗しました。");
      return;
    }
    if (editingId === id) cancelEdit();
    await load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl text-white">イベント・お知らせ</h1>
          <p className="mt-2 text-sm text-white/45">
            公開するとイベント・お知らせ画面に反映されます。下書きは公開ページに出ません。
          </p>
        </div>
        <Button
          type="button"
          onClick={startNew}
          className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
        >
          新規投稿
        </Button>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-4 text-sm text-amber-200/80">{notice}</p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}

      {editingId ? (
        <div className="mt-8 space-y-4 border border-white/15 bg-[#161616] p-5">
          <p className="text-xs tracking-wider text-[#c4a574]">
            {editingId === "new" ? "新規投稿" : "投稿を編集"}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>タイトル</Label>
              <Input
                value={draft.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setDraft((d) => ({
                    ...d,
                    title,
                    slug:
                      editingId === "new" && !d.slug
                        ? slugifyTitle(title)
                        : d.slug,
                  }));
                }}
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div>
              <Label>スラッグ（URL）</Label>
              <Input
                value={draft.slug}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, slug: e.target.value }))
                }
                placeholder="grand-opening"
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
              <p className="mt-1 text-[11px] text-white/35">
                /events/{draft.slug || "…"}
              </p>
            </div>
            <div>
              <Label>カバー画像 URL（任意）</Label>
              <Input
                value={draft.cover_image_url || ""}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, cover_image_url: e.target.value }))
                }
                placeholder="https://…"
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>抜粋</Label>
              <Textarea
                value={draft.excerpt || ""}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, excerpt: e.target.value }))
                }
                rows={2}
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>本文</Label>
              <Textarea
                value={draft.body_markdown || ""}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, body_markdown: e.target.value }))
                }
                rows={10}
                placeholder="本文（改行はそのまま表示されます）"
                className="mt-2 rounded-none border-white/20 bg-black/40 font-mono text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-white/80">
              <input
                type="checkbox"
                checked={draft.is_published}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, is_published: e.target.checked }))
                }
                className="size-4 accent-[#c4a574]"
              />
              公開する
            </label>
            <label className="flex items-center gap-2 text-sm text-white/80 sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(draft.booking_enabled)}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    booking_enabled: e.target.checked,
                  }))
                }
                className="size-4 accent-[#c4a574]"
              />
              予約導線を表示する（ログイン後、支払い画面へ直行）
            </label>
            {draft.booking_enabled ? (
              <>
                <div>
                  <Label>開催日（カレンダー）</Label>
                  <Input
                    type="date"
                    value={toTokyoDate(draft.booking_start_at)}
                    onChange={(e) => {
                      const date = e.target.value;
                      const time =
                        toTokyoTime(draft.booking_start_at) || "10:00";
                      const iso = combineTokyoDateAndTime(date, time);
                      setDraft((d) => ({ ...d, booking_start_at: iso }));
                    }}
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
                <div>
                  <Label>開始時刻</Label>
                  <select
                    value={toTokyoTime(draft.booking_start_at) || ""}
                    onChange={(e) => {
                      const time = e.target.value;
                      const date =
                        toTokyoDate(draft.booking_start_at) ||
                        new Intl.DateTimeFormat("en-CA", {
                          timeZone: "Asia/Tokyo",
                        }).format(new Date());
                      const iso = combineTokyoDateAndTime(date, time);
                      setDraft((d) => ({ ...d, booking_start_at: iso }));
                    }}
                    className="mt-2 flex h-9 w-full rounded-none border border-white/20 bg-black/40 px-3 text-sm text-white"
                  >
                    <option value="" disabled>
                      時刻を選択
                    </option>
                    {EVENT_TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm text-white/80">
                    <input
                      type="checkbox"
                      checked={Boolean(draft.booking_recurring)}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          booking_recurring: e.target.checked,
                        }))
                      }
                      className="size-4 accent-[#c4a574]"
                    />
                    定期開催（毎週、最初の日時と同じ曜日・時刻）
                  </label>
                  <p className="mt-1 text-[11px] text-white/35">
                    オンにしたら、終了日か回数のどちらか一方を指定します。初回を含み、最大104回です。
                  </p>
                </div>
                {draft.booking_recurring ? (
                  <>
                    <div>
                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="radio"
                          name="recurrenceMode"
                          checked={draft.recurrenceMode === "until"}
                          onChange={() =>
                            setDraft((d) => ({ ...d, recurrenceMode: "until" }))
                          }
                          className="size-4 accent-[#c4a574]"
                        />
                        いつまで
                      </label>
                      <Input
                        type="date"
                        value={draft.booking_recurrence_until || ""}
                        disabled={draft.recurrenceMode !== "until"}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            booking_recurrence_until: e.target.value,
                          }))
                        }
                        className="mt-2 rounded-none border-white/20 bg-black/40 disabled:opacity-40"
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-2 text-sm text-white/80">
                        <input
                          type="radio"
                          name="recurrenceMode"
                          checked={draft.recurrenceMode === "count"}
                          onChange={() =>
                            setDraft((d) => ({ ...d, recurrenceMode: "count" }))
                          }
                          className="size-4 accent-[#c4a574]"
                        />
                        何回
                      </label>
                      <Input
                        type="number"
                        min={2}
                        max={104}
                        value={draft.booking_recurrence_count || 8}
                        disabled={draft.recurrenceMode !== "count"}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            booking_recurrence_count: Number(e.target.value) || 2,
                          }))
                        }
                        className="mt-2 rounded-none border-white/20 bg-black/40 disabled:opacity-40"
                      />
                    </div>
                  </>
                ) : null}
                <div>
                  <Label>料金（1名あたり・円）</Label>
                  <Input
                    type="number"
                    min={0}
                    step={100}
                    value={
                      draft.booking_price_yen ??
                      DEFAULT_FACILITY.base_price_yen
                    }
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        booking_price_yen: Number(e.target.value) || 0,
                      }))
                    }
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                  <p className="mt-1 text-[11px] text-white/35">
                    予約人数 × この単価がお支払い合計になります。
                  </p>
                </div>
                <div>
                  <Label>定員（MAX）</Label>
                  <Input
                    type="number"
                    min={1}
                    max={20}
                    value={draft.booking_guests || 4}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        booking_guests: Number(e.target.value) || 1,
                      }))
                    }
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                  <p className="mt-1 text-[11px] text-white/35">
                    この人数まで複数予約を受け付けます（1名・複数名どちらも可）。
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <Label>予約導線の補足文（任意）</Label>
                  <Input
                    value={draft.booking_note || ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, booking_note: e.target.value }))
                    }
                    placeholder="例：グランドオープン特別枠としてご予約ください"
                    className="mt-2 rounded-none border-white/20 bg-black/40"
                  />
                </div>
              </>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
            >
              {saving ? "保存中…" : "保存"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={cancelEdit}
              className="rounded-none border-white/20"
            >
              キャンセル
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-8 divide-y divide-white/10 border border-white/10">
        {!loading && posts.length === 0 ? (
          <p className="px-4 py-8 text-sm text-white/40">
            投稿がまだありません。マイグレーションのシード（grand-opening）が入っていればここに表示されます。
          </p>
        ) : (
          posts.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-start justify-between gap-3 bg-[#121212] px-4 py-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] tracking-wider ${
                      p.is_published ? "text-emerald-300/80" : "text-white/35"
                    }`}
                  >
                    {p.is_published ? "公開" : "下書き"}
                  </span>
                  {p.booking_enabled ? (
                    <span className="text-[10px] tracking-wider text-[#c4a574]">
                      予約導線あり
                      {p.booking_recurring ? " · 定期" : ""}
                    </span>
                  ) : null}
                  <span className="text-[10px] text-white/30">
                    {formatPostDate(p.published_at || p.updated_at || null)}
                  </span>
                </div>
                <p className="mt-1 font-serif text-lg text-white">{p.title}</p>
                <p className="mt-1 truncate text-xs text-white/40">
                  /events/{p.slug}
                </p>
                {p.booking_enabled ? (
                  <p className="mt-1 text-xs text-[#c4a574]/90">
                    {recurrenceSummary(p) ||
                      (toTokyoDate(p.booking_start_at)
                        ? `${toTokyoDate(p.booking_start_at).replace(/-/g, "/")} ${toTokyoTime(p.booking_start_at) || ""}`
                        : "日時未設定")}
                    {" · "}
                    {formatEventPrice(
                      p.booking_price_yen ?? DEFAULT_FACILITY.base_price_yen,
                    )}
                  </p>
                ) : null}
                {p.excerpt ? (
                  <p className="mt-2 line-clamp-2 text-xs text-white/50">
                    {p.excerpt}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="border border-white/20 px-3 py-1.5 text-xs text-white/70 hover:bg-white/5"
                >
                  編集
                </button>
                <a
                  href={p.is_published ? `/events/${p.slug}` : undefined}
                  target="_blank"
                  rel="noreferrer"
                  className={`border border-white/20 px-3 py-1.5 text-xs ${
                    p.is_published
                      ? "text-[#c4a574] hover:bg-white/5"
                      : "pointer-events-none text-white/25"
                  }`}
                >
                  公開ページ
                </a>
                <button
                  type="button"
                  onClick={() => void remove(p.id)}
                  className="border border-white/20 px-3 py-1.5 text-xs text-red-300/70 hover:bg-white/5"
                >
                  削除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default function AdminPostsPage() {
  return (
    <FacilityOwnerGate>
      <PostsBody />
    </FacilityOwnerGate>
  );
}
