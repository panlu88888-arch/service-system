import type { BoundModel } from "./after-sales-shipping";

export type QualityErpRow = { erp_code: string; name: string | null; short_name: string | null };

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const parts = (value: string) => value.split("+").filter(Boolean);
const bindingCodes = (binding: string | string[] | undefined) =>
  (Array.isArray(binding) ? binding : binding ? [binding] : []).map(normalize).filter(Boolean);

function productCategory(value: string) {
  if (value.includes("键盘")) return "键盘";
  if (value.includes("小音箱") || value.includes("合成器")) return "合成器";
  if (value.includes("音箱")) return "音箱";
  if (value.includes("鼓棒")) return "鼓棒";
  if (value.includes("麦克风")) return "麦克风";
  if (/^(?:白色)?m1(?:白色)?$/.test(value)) return "m1";
  return undefined;
}

const standardPrefixes = new Set(["键盘", "音箱", "合成器", "鼓棒", "麦克风", "m1"]);

export function buildQualityErpMatcher(rows: QualityErpRow[], models: BoundModel[]) {
  const canonicalCodes = new Map(rows.map(row => [normalize(row.erp_code), row.erp_code]));
  const aliases = new Map<string, Set<string>>();
  const bindings = new Map<string, Set<string>>();
  const categories = new Map<string, Set<string>>();
  const add = (index: Map<string, Set<string>>, key: string, values: string[]) => {
    if (!key) return;
    if (!index.has(key)) index.set(key, new Set());
    const entry = index.get(key)!;
    for (const value of values) entry.add(value);
  };
  const addCategory = (code: string, name: string) => {
    if (parts(name).length > 1) return;
    const category = productCategory(name);
    if (category) add(categories, code, [category]);
  };
  for (const row of rows) {
    for (const name of [row.short_name, row.name]) {
      if (!name) continue;
      const alias = normalize(name);
      add(aliases, alias, [row.erp_code]);
      addCategory(row.erp_code, alias);
    }
  }
  const addBinding = (name: string, rawCodes: string | string[] | undefined) => {
    const codes = bindingCodes(rawCodes);
    if (!codes.length) return;
    // Keep unknown codes as candidates so that a missing catalog entry cannot turn a combination into a false single-code match.
    const canonical = codes.map(code => canonicalCodes.get(code) ?? code);
    const alias = normalize(name);
    add(bindings, alias, canonical);
    if (canonical.length === 1) addCategory(canonical[0], alias);
  };
  for (const model of models) {
    if (!model || typeof model.name !== 'string') continue;
    addBinding(model.name, model.erpCode);
    if (!Array.isArray(model.children)) continue;
    model.children.forEach((child, index) => {
      if (typeof child === 'string') addBinding(child, model.childErpCodes?.[index]);
    });
  }

  function lookup(value: string): { codes: Iterable<string>; unresolved: boolean } | undefined {
    const exactCode = canonicalCodes.get(value);
    if (exactCode) return { codes: [exactCode], unresolved: false };
    const binding = bindings.get(value);
    if (binding?.size) return { codes: binding, unresolved: false };
    const catalogMatches = aliases.get(value);
    if (catalogMatches?.size) return { codes: catalogMatches, unresolved: catalogMatches.size > 1 };
  }

  function resolve(model: string | null) {
    const value = normalize(model ?? "");
    const matches = lookup(value) ?? (() => {
      const components = parts(value).map(lookup);
      return {
        codes: components.flatMap(component => [...(component?.codes ?? [])]),
        unresolved: !components.length || components.some(component => !component || component.unresolved),
      };
    })();
    return { codes: [...new Set(matches.codes)], unresolved: matches.unresolved };
  }

  return {
    salesCodes(model: string | null) {
      const value = normalize(model ?? "");
      const whole = lookup(value);
      if (whole) return whole.unresolved ? [] : [...whole.codes];
      return [...new Set(parts(value).flatMap(part => {
        const match = lookup(part);
        return match && !match.unresolved ? [...match.codes] : [];
      }))];
    },
    defectiveCode(model: string | null, reason: string) {
      const [prefix, ...detail] = normalize(reason).split("-");
      if (!prefix || !detail.join("")) return;
      const { codes, unresolved } = resolve(model);
      if (unresolved) return;
      const named = standardPrefixes.has(prefix) ? undefined : lookup(prefix);
      const matches = codes.filter(code => categories.get(code)?.has(prefix) ||
        (named && !named.unresolved && [...named.codes].includes(code)));
      // Check the whole order before filtering to the report scope. A different code may be the defective component.
      if (matches.length === 1 && canonicalCodes.get(normalize(matches[0])) === matches[0]) return matches[0];
    },
  };
}
