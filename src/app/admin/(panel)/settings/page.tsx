"use client";

import { useState } from "react";
import {
  FacilityOwnerGate,
  useAdminSession,
} from "@/components/admin/role-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canManageFacility } from "@/lib/roles";
import { DEFAULT_FACILITY } from "@/types/database";

type Draft = {
  base: number;
  extra: number;
  open: string;
  close: string;
  policy: string;
};

function SettingsForm() {
  const session = useAdminSession();
  const canEdit = session ? canManageFacility(session.role) : false;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    base: DEFAULT_FACILITY.base_price_yen,
    extra: DEFAULT_FACILITY.extra_guest_price_yen,
    open: DEFAULT_FACILITY.open_time.slice(0, 5),
    close: DEFAULT_FACILITY.close_time.slice(0, 5),
    policy: DEFAULT_FACILITY.cancel_policy_markdown,
  });
  const [snapshot, setSnapshot] = useState<Draft>(draft);
  const locked = !editing;

  function startEdit() {
    setSnapshot({ ...draft });
    setEditing(true);
  }

  function cancelEdit() {
    setDraft({ ...snapshot });
    setEditing(false);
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

      <form
        className="mt-8 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (locked) return;
          alert("デモ保存です。Supabase facility_settings に接続予定。");
          setSnapshot({ ...draft });
          setEditing(false);
        }}
      >
        <fieldset disabled={locked} className="space-y-5 disabled:opacity-55">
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

        <div className="flex flex-wrap gap-2">
          {!editing ? (
            <Button
              type="button"
              disabled={!canEdit}
              onClick={startEdit}
              className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5 disabled:opacity-40"
            >
              編集
            </Button>
          ) : (
            <>
              <Button
                type="submit"
                className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
              >
                保存
              </Button>
              <Button
                type="button"
                onClick={cancelEdit}
                className="rounded-none border border-white/20 bg-transparent text-white hover:bg-white/5"
              >
                キャンセル
              </Button>
            </>
          )}
        </div>
      </form>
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
