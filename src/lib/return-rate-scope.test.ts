import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReturnRateMatcher, parseReturnRateScope } from "./return-rate-scope";

const erpRows = [
  { erp_code: "31.0000.19", name: "白色36键双键盘（第二代）", short_name: "白色双键盘" },
  { erp_code: "61.0000.06", name: "黑色音箱", short_name: "黑音箱" },
];
const models = [
  { name: "双键盘+音箱", children: ["白色双键盘+黑音箱", "黑色双键盘+白音箱"], childErpCodes: [["31.0000.19", "61.0000.06"], ["31.0000.20", "61.0000.07"]] },
  { name: "白色双键盘旧款名称", children: [], erpCode: "31.0000.19" },
];

test("saved scopes accept a reset and reject an empty selection", () => {
  assert.deepEqual(parseReturnRateScope({ erpCodes: null }), { erpCodes: null });
  assert.deepEqual(parseReturnRateScope({ erpCodes: ["31.0000.19 ", "31.0000.19"] }), { erpCodes: ["31.0000.19"] });
  assert.equal(parseReturnRateScope({ erpCodes: [] }), undefined);
  assert.equal(parseReturnRateScope({ erpCodes: [42] }), undefined);
});

test("selected codes match historical aliases and bound models without matching neighboring codes", () => {
  const matches = buildReturnRateMatcher(["31.0000.19"], erpRows.slice(0, 1), models);
  for (const value of ["31.0000.19", "组合（31.0000.19＋61.0000.06）", "白色双键盘", "白色36键双键盘(第二代)", "白色双键盘旧款名称", "白色双键盘 + 黑音箱"]) {
    assert.equal(matches(value), true, value);
  }
  for (const value of ["31.0000.190", "131.0000.19", "31.0000.19.1", "礼盒款白色", "黑色双键盘+白音箱", "黑音箱", null]) {
    assert.equal(matches(value), false, String(value));
  }
});

test("a combination matching two selected codes is included only once", () => {
  const matches = buildReturnRateMatcher(erpRows.map(row => row.erp_code), erpRows, models);
  const sales = [{ model: "白色双键盘+黑音箱", quantity: 4 }, { model: "黑音箱", quantity: 2 }, { model: "其他", quantity: 100 }];
  const returns = ["白色双键盘+黑音箱", "其他"];
  assert.equal(sales.filter(row => matches(row.model)).reduce((sum, row) => sum + row.quantity, 0), 6);
  assert.equal(returns.filter(matches).length, 1);
});
