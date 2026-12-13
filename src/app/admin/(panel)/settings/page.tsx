"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FacilityOwnerGate,
  useAdminSession,
} from "@/components/admin/role-gate";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canManageFacility } from "@/lib/roles";
import { DEFAULT_FACILITY, type FacilitySettings } from "@/types/database";

type LinkDraft = { amount: string; url: string };

type Draft = {
  base: number;
  extra: number;
  open: string;
  close: string;
  policy: string;
  maintenance: boolean;
  maintenanceMessage: string;
  horizon: number;
  cutoff: number;
  instagram: string;
  holdMinutes: number;
  paymentMinutes: number;
  links: LinkDraft[];
};

function SettingsForm() {
  const session = useAdminSession();
  const canEdit = session ? canManageFacility(session.role) : false;
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft>({
    base: DEFAULT_FACILITY.base_price_yen,
    extra: DEFAULT_FACILITY.extra_guest_price_yen,
    open: DEFAULT_FACILITY.open_time.slice(0, 5),
    close: DEFAULT_FACILITY.close_time.slice(0, 5),
    policy: DEFAULT_FACILITY.cancel_policy_markdown,
    maintenance: false,
    maintenanceMessage: "",
    horizon: DEFAULT_FACILITY.booking_horizon_days ?? 14,
    cutoff: DEFAULT_FACILITY.cutoff_minutes ?? 15,
    instagram: "",
    holdMinutes: DEFAULT_FACILITY.provisional_hold_minutes ?? 10,
    paymentMinutes: DEFAULT_FACILITY.provisional_payment_minutes ?? 1440,
    links: [],
  });
  const [snapshot, setSnapshot] = useState<Draft>(draft);
  const locked = !editing;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/facility");
      const json = (await res.json()) as {
        settings?: FacilitySettings;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "読み込みに失敗しました。");
        return;
      }
      if (json.settings) {
        const next: Draft = {
          base: json.settings.base_price_yen,
          extra: json.settings.extra_guest_price_yen,
          open: json.settings.open_time.slice(0, 5),
          close: json.settings.close_time.slice(0, 5),
          policy: json.settings.cancel_policy_markdown,
          maintenance: Boolean(json.settings.maintenance_mode),
          maintenanceMessage: json.settings.maintenance_message || "",
          horizon: json.settings.booking_horizon_days ?? 14,
          cutoff: json.settings.cutoff_minutes ?? 15,
          instagram: json.settings.instagram_url || "",
          holdMinutes: json.settings.provisional_hold_minutes ?? 10,
          paymentMinutes: json.settings.provisional_payment_minutes ?? 1440,
          links: (json.settings.airpay_payment_links || []).map((link) => ({
            amount: String(link.amountYen),
            url: link.url,
          })),
        };
        setDraft(next);
        setSnapshot(next);
      }
    } catch {
      setError("読み込みに失敗しました。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit() {
    setSnapshot({ ...draft });
    // 同じ位置に「保存」が差し替わると、クリックが submit に乗り移るため遅延する
    window.setTimeout(() => setEditing(true), 0);
  }

  function cancelEdit() {
    setDraft({ ...snapshot });
    setEditing(false);
  }

  async function save() {
    if (!editing || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/facility", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          open_time: draft.open,
          close_time: draft.close,
          base_price_yen: draft.base,
          extra_guest_price_yen: draft.extra,
          cancel_policy_markdown: draft.policy,
          maintenance_mode: draft.maintenance,
          maintenance_message: draft.maintenanceMessage,
          booking_horizon_days: draft.horizon,
          cutoff_minutes: draft.cutoff,
          instagram_url: draft.instagram,
          provisional_hold_minutes: draft.holdMinutes,
          provisional_payment_minutes: draft.paymentMinutes,
          airpay_payment_links: draft.links
            .filter((link) => link.amount.trim() || link.url.trim())
            .map((link) => ({
              amountYen: Number(link.amount),
              url: link.url,
            })),
        }),
      });
      const json = (await res.json()) as {
        settings?: FacilitySettings;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "保存に失敗しました。");
        return;
      }
      if (json.settings) {
        const next: Draft = {
          base: json.settings.base_price_yen,
          extra: json.settings.extra_guest_price_yen,
          open: json.settings.open_time.slice(0, 5),
          close: json.settings.close_time.slice(0, 5),
          policy: json.settings.cancel_policy_markdown,
          maintenance: Boolean(json.settings.maintenance_mode),
          maintenanceMessage: json.settings.maintenance_message || "",
          horizon: json.settings.booking_horizon_days ?? 14,
          cutoff: json.settings.cutoff_minutes ?? 15,
          instagram: json.settings.instagram_url || "",
          holdMinutes: json.settings.provisional_hold_minutes ?? 10,
          paymentMinutes: json.settings.provisional_payment_minutes ?? 1440,
          links: (json.settings.airpay_payment_links || []).map((link) => ({
            amount: String(link.amountYen),
            url: link.url,
          })),
        };
        setDraft(next);
        setSnapshot(next);
      } else {
        setSnapshot({ ...draft });
      }
      setEditing(false);
    } catch {
      setError("保存に失敗しました。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl">
      <div>
        <h1 className="font-serif text-3xl text-white">施設設定</h1>
        <p className="mt-2 text-sm text-white/45">
          通常は閲覧のみ。編集は下部の「編集」から行います。
        </p>
      </div>
      {!canEdit ? (
        <p className="mt-3 text-xs text-amber-200/70">
          現場スタッフアカウントでは編集できません。
        </p>
      ) : null}
      {loading ? (
        <p className="mt-4 text-sm text-white/40">読み込み中…</p>
      ) : null}
      {error ? (
        <p className="mt-4 text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      {draft.maintenance ? (
        <p className="mt-4 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-100/90">
          メンテナンスモード ON — LPは閲覧可。予約・会員ログイン等はメンテナンス画面になります（CMSは利用可）。
        </p>
      ) : null}

      <div className="mt-8 space-y-5">
        <fieldset disabled={locked} className="space-y-5 disabled:opacity-55">
          <div className="border border-white/10 bg-[#161616] p-4">
            <label className="flex items-start gap-3 text-sm text-white/85">
              <input
                type="checkbox"
                checked={draft.maintenance}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, maintenance: e.target.checked }))
                }
                className="mt-0.5 size-4 accent-[#c4a574]"
              />
              <span>
                <span className="block">メンテナンス中にする</span>
                <span className="mt-1 block text-[11px] text-white/40">
                  ONにすると予約・会員ログインなどはメンテナンス画面になります。トップのLPは引き続き閲覧できます。
                </span>
              </span>
            </label>
            {draft.maintenance ? (
              <div className="mt-4">
                <Label>表示メッセージ（任意）</Label>
                <Textarea
                  value={draft.maintenanceMessage}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      maintenanceMessage: e.target.value,
                    }))
                  }
                  rows={3}
                  placeholder="例：システム改修のため、○月○日 ○時までご利用いただけません。"
                  className="mt-2 rounded-none border-white/20 bg-black/40"
                />
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>開店</Label>
              <Input
                value={draft.open}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, open: e.target.value }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div>
              <Label>閉店</Label>
              <Input
                value={draft.close}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, close: e.target.value }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>基本料金（円 / 2時間）</Label>
              <Input
                type="number"
                value={draft.base}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, base: Number(e.target.value) }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
            <div>
              <Label>追加人数料金（円）</Label>
              <Input
                type="number"
                value={draft.extra}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, extra: Number(e.target.value) }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>予約受付日数（本日〜+N日）</Label>
              <Input
                type="number"
                min={0}
                max={90}
                value={draft.horizon}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, horizon: Number(e.target.value) }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
              <p className="mt-1 text-[10px] text-white/35">
                デフォルト 14。日付は毎日 JST 0時に繰り上がります。
              </p>
            </div>
            <div>
              <Label>予約締切（開始の何分前）</Label>
              <Input
                type="number"
                min={0}
                max={180}
                value={draft.cutoff}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, cutoff: Number(e.target.value) }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
              <p className="mt-1 text-[10px] text-white/35">
                デフォルト 15。開始時刻の N 分前を過ぎると予約不可。
              </p>
            </div>
          </div>
          <div>
            <Label>Instagram URL</Label>
            <Input
              type="url"
              value={draft.instagram}
              onChange={(e) =>
                setDraft((d) => ({ ...d, instagram: e.target.value }))
              }
              placeholder="https://www.instagram.com/..."
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
            <p className="mt-1 text-[10px] text-white/35">
              LPのヘッダー・フッターにアイコンリンクとして表示されます。
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>仮押さえの有効期限（分）</Label>
              <Input
                type="number"
                min={1}
                max={1440}
                disabled={locked}
                value={draft.holdMinutes}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    holdMinutes: Number(e.target.value) || 1,
                  }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
              <p className="mt-1 text-[10px] text-white/35">
                確認画面で枠を押さえる時間。初期値10分。
              </p>
            </div>
            <div>
              <Label>仮予約の有効期限（分）</Label>
              <Input
                type="number"
                min={1}
                max={43200}
                disabled={locked}
                value={draft.paymentMinutes}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    paymentMinutes: Number(e.target.value) || 1,
                  }))
                }
                className="mt-2 rounded-none border-white/20 bg-black/40"
              />
              <p className="mt-1 text-[10px] text-white/35">
                決済待ちの期限。初期値1440分（24時間）。過ぎると自動解除されます。
              </p>
            </div>
          </div>
          <div>
            <Label>Airペイ決済リンク（金額ごと）</Label>
            <div className="mt-2 space-y-2">
              {draft.links.map((link, index) => (
                <div key={index} className="grid grid-cols-[7rem_1fr_auto] gap-2">
                  <Input
                    type="number"
                    min={1}
                    disabled={locked}
                    value={link.amount}
                    placeholder="金額"
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        links: d.links.map((row, i) =>
                          i === index ? { ...row, amount: e.target.value } : row,
                        ),
                      }))
                    }
                    className="rounded-none border-white/20 bg-black/40"
                  />
                  <Input
                    type="url"
                    disabled={locked}
                    value={link.url}
                    placeholder="https://"
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        links: d.links.map((row, i) =>
                          i === index ? { ...row, url: e.target.value } : row,
                        ),
                      }))
                    }
                    className="rounded-none border-white/20 bg-black/40"
                  />
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        links: d.links.filter((_, i) => i !== index),
                      }))
                    }
                    className="border border-white/20 px-2 text-xs text-white/60 disabled:opacity-40"
                  >
                    削除
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={locked}
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  links: [...d.links, { amount: "", url: "" }],
                }))
              }
              className="mt-2 border border-white/20 px-3 py-1.5 text-xs text-white/70 disabled:opacity-40"
            >
              金額を追加
            </button>
            <p className="mt-1 text-[10px] text-white/35">
              予約合計と同じ金額のリンクだけが開きます。Airペイ管理画面のオンライン決済で発行した https:// のURLを貼ってください。
            </p>
          </div>
          <div>
            <Label>キャンセルポリシー（Markdown）</Label>
            <Textarea
              value={draft.policy}
              onChange={(e) =>
                setDraft((d) => ({ ...d, policy: e.target.value }))
              }
              rows={8}
              className="mt-2 rounded-none border-white/20 bg-black/40"
            />
          </div>
        </fieldset>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {!editing ? (
          <button
            type="button"
            disabled={!canEdit}
            onClick={startEdit}
            className="rounded-none border border-white/20 bg-transparent px-4 py-2 text-sm text-white hover:bg-white/5 disabled:opacity-40"
          >
            編集
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="rounded-none bg-[#c4a574] px-4 py-2 text-sm text-black hover:bg-[#d4b884] disabled:opacity-60"
            >
              {saving ? "保存中…" : "保存"}
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-none border border-white/20 bg-transparent px-4 py-2 text-sm text-white hover:bg-white/5"
            >
              キャンセル
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <FacilityOwnerGate>
      <SettingsForm />
    </FacilityOwnerGate>
  );
}
