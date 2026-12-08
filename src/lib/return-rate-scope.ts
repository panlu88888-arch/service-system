import type { SupabaseClient } from "@supabase/supabase-js";

export const returnRateScopeKey = "returnRateScope";
export const qualityReportScopeKey = "qualityReportScope";
export const maxReturnRateCodes = 100;

type ErpCode = { erp_code: string; name: string | null; short_name: string | null };
export type ReturnRateScope = { erpCodes: string[] | null };

export function parseReturnRateScope(value: unknown): ReturnRateScope | undefined {
  if (!value || typeof value !== "object" || !("erpCodes" in value)) return;
  const { erpCodes } = value;
  if (erpCodes === null) return { erpCodes: null };
  if (!Array.isArray(erpCodes) || !erpCodes.length || erpCodes.length > maxReturnRateCodes ||
      !erpCodes.every(code => typeof code === "string" && code.trim() && code.length <= 128)) return;
  return { erpCodes: [...new Set(erpCodes.map(code => code.trim()))] };
}

function normalizeModel(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, "");
}

function asStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function buildReturnRateMatcher(selectedCodes: string[], erpRows: ErpCode[], models: unknown) {
  const codes = new Set(selectedCodes.map(normalizeModel));
  const aliases = new Set<string>();
  const addAlias = (name: string | null) => {
    if (name?.trim()) aliases.add(normalizeModel(name));
  };

  for (const row of erpRows) {
    addAlias(row.name);
    addAlias(row.short_name);
  }

  const matchesBinding = (binding: unknown) => asStrings(binding).some(code => codes.has(normalizeModel(code)));
  if (Array.isArray(models)) {
    for (const model of models) {
      if (!model || typeof model.name !== "string") continue;
      if (matchesBinding(model.erpCode)) addAlias(model.name);
      if (!Array.isArray(model.children) || !Array.isArray(model.childErpCodes)) continue;
      model.children.forEach((child: unknown, index: number) => {
        if (typeof child === "string" && matchesBinding(model.childErpCodes[index])) addAlias(child);
      });
    }
  }

  const literals = [...codes].map(code => code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const codePattern = new RegExp(`(?:^|[^a-z0-9._-])(?:${literals.join("|")})(?=$|[^a-z0-9._-])`);
  return (model: string | null | undefined): boolean => {
    if (!model) return false;
    const value = model.normalize("NFKC").trim().toLowerCase();
    return aliases.has(normalizeModel(value)) || (codes.size > 0 && codePattern.test(value));
  };
}

export async function getConfiguredReturnRateMatcher(db: SupabaseClient) {
  const { data, error } = await db.from("system_config")
    .select("config_key,config_value").in("config_key", [returnRateScopeKey, "models"]);
  if (error) throw error;

  const stored = data.find(row => row.config_key === returnRateScopeKey);
  const scope = stored ? parseReturnRateScope(stored.config_value) : { erpCodes: null };
  if (!scope) throw new Error("Invalid saved return rate scope");
  if (scope.erpCodes === null) return { scope, matcher: () => false };

  const { data: erpRows, error: erpError } = await db.from("erp_codes")
    .select("erp_code,name,short_name").in("erp_code", scope.erpCodes);
  if (erpError) throw erpError;

  const models = data.find(row => row.config_key === "models")?.config_value;
  return { scope, matcher: buildReturnRateMatcher(scope.erpCodes, erpRows, models) };
}
