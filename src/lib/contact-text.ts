export type ContactFields = {
  customerName: string;
  phone: string;
  address: string;
};

const nameWord = String.raw`[\p{Letter}*＊·.'’-]+`;
const separator = String.raw`[\s,，;；]+`;
const addressLabel = "(?:收货地址|联系地址|详细地址|地址)";
const letter = new RegExp("\\p{Letter}", "u");
const emptyAddress = new RegExp(String.raw`^[,，;；]|^${addressLabel}\s*[:：]?$`);
const contactPattern = new RegExp([
  String.raw`^(?:(?:收件人姓名|收件人|收货人|联系人|客户姓名|姓名)\s*[:：]\s*)?`,
  String.raw`(${nameWord}(?:[ \u3000]+${nameWord})*)`,
  separator,
  String.raw`(?:(?:手机(?:号码?)?|电话(?:号码?)?|联系电话|联系方式)\s*[:：]\s*)?`,
  String.raw`((?:\+86[ -]?)?(?:1[3-9]\d{9}|0\d{2,3}-?\d{7,8})(?:[-－]\d{1,8})?)`,
  separator,
  String.raw`(?:${addressLabel}\s*[:：]\s*)?(\S[\s\S]*)$`,
].join(""), "u");

export function parseContactText(text: string): ContactFields | null {
  if (text.length > 2_000) return null;
  const match = contactPattern.exec(text.trim());
  if (!match) return null;
  const [, customerName, phone, address] = match;
  if (!letter.test(customerName) || !letter.test(address) || emptyAddress.test(address)) return null;
  return { customerName, phone, address };
}
