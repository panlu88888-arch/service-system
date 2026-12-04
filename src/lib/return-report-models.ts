import type { SupabaseClient } from "@supabase/supabase-js";

export const additionalReturnReportCodes = ["61.0000.10", "61.0000.11"] as const;

export async function getReturnReportModelMatcher(db: SupabaseClient) {
  const { data, error } = await db.from("erp_codes")
    .select("erp_code,name,short_name")
    .in("erp_code", [...additionalReturnReportCodes]);
  if (error) throw error;

  const names = new Set<string>([
    ...additionalReturnReportCodes,
    "双36键和单音源合成器礼盒套装（白色）",
    "双36键和单音源合成器礼盒套装（黑色）",
  ]);
  for (const item of data ?? []) {
    for (const value of [item.name, item.short_name]) {
      if (typeof value === "string" && value.trim()) names.add(value.trim());
    }
  }

  return (model: string | null | undefined): boolean => {
    const value = model?.trim() ?? "";
    return value.includes("双键盘") || value.includes("礼盒款") || names.has(value) ||
      /(?:^|[^\d.])61\.0000\.(?:10|11)(?:$|[^\d.])/.test(value);
  };
}

