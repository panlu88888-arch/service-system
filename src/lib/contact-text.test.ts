import assert from "node:assert/strict";
import { test } from "node:test";
import { parseContactText } from "./contact-text";

const contact = { customerName: "测试员", phone: "13800000000-9150", address: "江苏省 苏州市 吴中区 测试路14栋1901" };

test("pasted contacts keep the phone suffix and full address", () => {
  assert.deepEqual(parseContactText(Object.values(contact).join("，")), contact);
  assert.deepEqual(parseContactText(Object.values(contact).join(", ")), contact);
  assert.deepEqual(parseContactText(Object.values(contact).join("\t")), contact);
  assert.deepEqual(parseContactText(
    "姓名：测试员\r\n电话：13800000000-9150\r\n收货地址：江苏省 苏州市 吴中区 测试路14栋1901",
  ), contact);
  assert.deepEqual(parseContactText("李四, 0512-12345678-90, 测试路1号, 3单元"), {
    customerName: "李四", phone: "0512-12345678-90", address: "测试路1号, 3单元",
  });
});

test("incomplete or unrelated text does not fill contact fields", () => {
  for (const text of ["测试员，13800000000-9150", "测试员，13800000000-9150，地址：", "测试员，123456789012345，江苏省测试路", "测试员，13800000000-9150，，", "https://example.test/order.png"]) {
    assert.equal(parseContactText(text), null);
  }
});
