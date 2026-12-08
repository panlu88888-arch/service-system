import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQualityErpMatcher } from "./quality-report-erp";

const rows = [
  { erp_code: "31.0000.19", short_name: "白色双键盘", name: "白色双键盘商品" },
  { erp_code: "31.0000.20", short_name: "黑色双键盘", name: "黑色双键盘商品" },
  { erp_code: "61.0000.06", short_name: "黑色音箱", name: "二代黑色音箱商品" },
  { erp_code: "61.0000.10", short_name: "礼盒", name: "礼盒款" },
  { erp_code: "61.0000.100", short_name: "礼盒", name: "另一件礼盒款" },
];
const matcher = buildQualityErpMatcher(rows, [{
  name: "双键盘+音箱",
  children: ["混色套装", "双键盘套装"],
  childErpCodes: [["31.0000.19", "61.0000.06"], ["31.0000.19", "31.0000.20"]],
}]);

test("sales resolves bindings, names, short names and exact codes once per item", () => {
  assert.deepEqual(matcher.salesCodes("混色套装"), ["31.0000.19", "61.0000.06"]);
  assert.deepEqual(matcher.salesCodes(" 白色双键盘商品 ＋ 白色双键盘 + 61.0000.06 "), ["31.0000.19", "61.0000.06"]);
  assert.deepEqual(matcher.salesCodes("61.0000.100"), ["61.0000.100"]);
  assert.deepEqual(matcher.salesCodes("礼盒"), []);
  assert.deepEqual(matcher.salesCodes("双键盘"), []);
});

test("a defect goes to exactly one original component, including unselected components", () => {
  assert.equal(matcher.defectiveCode("混色套装", "键盘-按键失灵"), "31.0000.19");
  assert.equal(matcher.defectiveCode("混色套装", "音箱-无声"), "61.0000.06");
  assert.equal(matcher.defectiveCode("双键盘套装", "键盘-按键失灵"), undefined);
  assert.equal(matcher.defectiveCode("双键盘套装", "黑色双键盘-按键失灵"), "31.0000.20");
  assert.equal(matcher.defectiveCode("白色双键盘", "音箱-无声"), undefined);
  assert.equal(matcher.defectiveCode("白色双键盘", "客户不喜欢"), undefined);
  assert.equal(matcher.defectiveCode("白色双键盘+未绑定产品", "键盘-无声"), undefined);
});
