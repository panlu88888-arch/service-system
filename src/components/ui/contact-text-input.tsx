"use client";

import { useId, useState } from "react";
import { ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { parseContactText, type ContactFields } from "@/lib/contact-text";

export function ContactTextInput({ onApply }: { onApply: (contact: ContactFields) => void }) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  function applyContact() {
    const contact = parseContactText(text);
    if (!contact) {
      setError("请按「姓名，电话，地址」的顺序粘贴，字段可用逗号或换行分隔。");
      return;
    }
    onApply(contact);
    setText("");
    setError("");
    setOpen(false);
  }

  return (
    <div className="space-y-2 rounded-lg border bg-gray-50 p-3">
      <Button type="button" variant="ghost" className="h-auto px-2 py-1 text-blue-600" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ScanLine className="h-4 w-4" />{open ? "收起文字识别" : "文字识别"}
      </Button>
      {open && (
        <div className="space-y-2">
          <label className="text-sm" htmlFor={inputId}>收货信息</label>
          <div className="flex flex-wrap items-start gap-2">
            <Textarea id={inputId} className="min-w-48 flex-1 bg-white" rows={2} maxLength={2000} value={text}
              placeholder="粘贴姓名、电话和地址，可用逗号或换行隔开"
              onChange={event => { setText(event.target.value); setError(""); }} />
            <Button type="button" onClick={applyContact} disabled={!text.trim()}>识别并填入</Button>
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
