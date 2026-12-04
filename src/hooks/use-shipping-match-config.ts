"use client";

import { useEffect, useState } from "react";
import { useConfig } from "@/contexts/config-context";
import { useErpCodes } from "@/contexts/erp-code-context";

type MatchData = { config: NonNullable<ReturnType<typeof useConfig>["config"]>; erpCodes: ReturnType<typeof useErpCodes>["erpCodes"] };

// Always use saved, current bindings rather than a possibly stale dashboard context.
export function useShippingMatchConfig(active: boolean) {
  const [data, setData] = useState<MatchData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    setError("");
    if (!active) return;
    const controller = new AbortController();
    const options = { cache: "no-store" as const, signal: controller.signal };
    Promise.all([fetch("/api/config?strict=1", options), fetch("/api/erp-codes", options)])
      .then(async ([configRes, erpRes]) => {
        const [config, erp] = await Promise.all([configRes.json(), erpRes.json()]);
        if (!configRes.ok || !erpRes.ok || !config.success || !Array.isArray(config.data?.models) || !Array.isArray(erp.data)) throw new Error("配置读取失败");
        if (!controller.signal.aborted) setData({ config: config.data, erpCodes: erp.data });
      }).catch(() => { if (!controller.signal.aborted) setError("最新型号或 ERP 编码读取失败，请关闭窗口后重试。"); });
    return () => controller.abort();
  }, [active]);
  return { data: active ? data : null, error, loading: active && !data && !error };
}
