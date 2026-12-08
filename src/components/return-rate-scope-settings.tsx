"use client";

import { useMemo, useState } from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useErpCodes } from "@/contexts/erp-code-context";
import { maxReturnRateCodes, qualityReportScopeKey, returnRateScopeKey, type ReturnRateScope } from "@/lib/return-rate-scope";

export function ReturnRateScopeSettings({ scope, onSaved, report = "return" }: {
  scope: ReturnRateScope | undefined;
  onSaved: () => void;
  report?: "return" | "quality";
}) {
  const isQuality = report === "quality";
  const title = isQuality ? "ERP 编码设置" : "统计编码设置";
  const { erpCodes, loading } = useErpCodes();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const choices = useMemo(() => {
    const options = new Map(erpCodes.map(row => [row.erp_code, row.short_name?.trim() || (isQuality ? "未设置简称" : row.name || "")]));
    for (const code of selected) {
      if (!options.has(code)) options.set(code, "ERP 编码库中未找到");
    }
    const term = search.trim().toLowerCase();
    const names = new Map(erpCodes.map(row => [row.erp_code, row.name]));
    return [...options].filter(([code, label]) => `${code} ${label} ${names.get(code) ?? ""}`.toLowerCase().includes(term));
  }, [erpCodes, isQuality, search, selected]);

  const changeOpen = (next: boolean) => {
    if (saving) return;
    if (next) {
      setSelected(scope?.erpCodes ?? []);
      setSearch("");
      setError("");
    }
    setOpen(next);
  };

  const save = async (codes: string[] | null) => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: { [isQuality ? qualityReportScopeKey : returnRateScopeKey]: { erpCodes: codes } } }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "保存失败，请重试");
      setOpen(false);
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "保存失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={!scope}>
          <Settings2 aria-hidden="true" /> {title}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{isQuality
            ? "选择质量报告要统计的 ERP 编码。报表按编码分别统计，并显示 ERP 编码库中的简称。"
            : "请选择退货报告要统计的 ERP 编码。退货原因分析与退货率汇总共用此设置，保存后立即刷新。"}</DialogDescription>
        </DialogHeader>
        <Input aria-label="搜索 ERP 编码" placeholder="搜索 ERP 编码、简称或名称" value={search} onChange={event => setSearch(event.target.value)} />
        <div className="max-h-[36vh] min-h-28 overflow-y-auto rounded-md border p-1" role="group" aria-label="ERP 编码选项">
          {loading && <p className="p-3 text-sm text-muted-foreground">正在加载 ERP 编码…</p>}
          {!loading && !choices.length && <p className="p-3 text-sm text-muted-foreground">未找到 ERP 编码</p>}
          {choices.map(([code, name]) => {
            const checked = selected.includes(code);
            return (
              <label key={code} className="flex cursor-pointer items-start gap-3 rounded px-2 py-2 text-sm hover:bg-muted">
                <input className="mt-0.5 size-4 shrink-0" type="checkbox" checked={checked}
                  disabled={saving || (!checked && selected.length >= maxReturnRateCodes)}
                  onChange={() => setSelected(values => checked ? values.filter(value => value !== code) : [...values, code])} />
                <span className="break-all" title={code}>
                  {isQuality ? <span className="font-medium">{name || "未设置简称"}</span> : (
                    <><span className="font-medium">{code}</span>{name && <span className="ml-2 text-muted-foreground">{name}</span>}</>
                  )}
                </span>
              </label>
            );
          })}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">已选 {selected.length} 个{selected.length === maxReturnRateCodes && "（已达上限）"}</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <DialogFooter className="flex-wrap">
          {isQuality && scope?.erpCodes && <Button type="button" variant="outline" disabled={saving} onClick={() => save(null)}>恢复默认范围</Button>}
          <Button type="button" variant="outline" disabled={saving} onClick={() => changeOpen(false)}>取消</Button>
          <Button type="button" disabled={saving || !selected.length} onClick={() => save(selected)}>{saving ? "正在保存…" : "保存设置"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
