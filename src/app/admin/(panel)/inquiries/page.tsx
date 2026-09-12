"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function AdminInquiriesPage() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  return (
    <div className="max-w-xl">
      <h1 className="font-serif text-3xl text-white">問い合わせ</h1>
      <p className="mt-2 text-sm text-white/45">
        現場スタッフは送信のみ。system_admin は受信一覧を閲覧。
      </p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          alert("デモ送信です。");
          setSubject("");
          setBody("");
        }}
      >
        <div>
          <Label>件名</Label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-2 rounded-none border-white/20 bg-black/40"
          />
        </div>
        <div>
          <Label>内容</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            className="mt-2 rounded-none border-white/20 bg-black/40"
          />
        </div>
        <Button
          type="submit"
          className="rounded-none bg-[#c4a574] text-black hover:bg-[#d4b884]"
        >
          送信
        </Button>
      </form>
    </div>
  );
}
