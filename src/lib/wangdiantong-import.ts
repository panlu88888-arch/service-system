import * as XLSX from 'xlsx';
import { createHash } from 'node:crypto';

export const columns = [
  ['店铺', 'shop'], ['原始单号', 'order_no'], ['货品名称', 'product_name'],
  ['客服备注', 'customer_note'], ['货品编号', 'sku'], ['货品成交总价', 'total_price'],
  ['订单类型', 'order_type'], ['货品数量', 'quantity'], ['仓库', 'warehouse'],
  ['货品成交价', 'unit_price'], ['收货地区', 'region'], ['物流单号', 'tracking_no'],
  ['发货时间', 'shipped_at'], ['下单时间', 'ordered_at'],
] as const;
export type Order = Record<typeof columns[number][1], string> & { source_key: string };
export const maxFileSize = 20 * 1024 * 1024;

const text = (input: unknown) => {
  // 旺店通原始 CSV 使用 ="文本" 保留长订单号、编码和日期格式。
  const raw = String(input ?? '').trim();
  const wrapped = /^="((?:[^"]|"")*)"$/.exec(raw);
  const value = wrapped ? wrapped[1].replace(/""/g, '"').trim() : raw;
  return value.toUpperCase() === 'NA' ? '' : value;
};
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function dateValue(input: unknown): string {
  if (typeof input === 'number') {
    const date = XLSX.SSF.parse_date_code(input);
    if (!date) throw new Error('日期格式错误');
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.y}-${pad(date.m)}-${pad(date.d)} ${pad(date.H)}:${pad(date.M)}:${pad(date.S)}`;
  }
  const value = text(input);
  if (!value) return '';
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  if (!match) throw new Error('日期格式错误');
  const [, y, m, d, hour = '00', min = '00', sec = '00'] = match;
  const normalized = `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')} ${hour.padStart(2,'0')}:${min}:${sec}`;
  const date = new Date(normalized.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19) !== normalized.replace(' ', 'T')) throw new Error('无效日期');
  return normalized;
}

function decimal(value: unknown, label: string, integer = false): string {
  let normalized = text(value).replace(/,/g, '');
  if (integer && /^-?\d+\.0+$/.test(normalized)) normalized = normalized.replace(/\.0+$/, '');
  if (!normalized || !/^-?\d+(?:\.\d+)?$/.test(normalized) || !Number.isFinite(Number(normalized)) || (integer && !Number.isSafeInteger(Number(normalized)))) {
    throw new Error(`${label}格式错误`);
  }
  return normalized;
}

export function parseOrders(bytes: Buffer, filename: string) {
  const csv = /\.csv$/i.test(filename);
  let workbook: XLSX.WorkBook;
  if (csv) {
    let source: string;
    try { source = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { source = new TextDecoder('gb18030', { fatal: true }).decode(bytes); }
    workbook = XLSX.read(source.replace(/^\uFEFF/, ''), { type: 'string', raw: true, FS: ',' });
  } else if (/\.xlsx?$/i.test(filename)) {
    workbook = XLSX.read(bytes, { type: 'buffer', raw: true });
  } else throw new Error('请选择 CSV、XLSX 或 XLS 文件');
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('文件中没有工作表');
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '', blankrows: false });
  const headers = (raw.shift() || []).map(text);
  const missing = columns.filter(([label]) => !headers.includes(label)).map(([label]) => label);
  if (missing.length) throw new Error(`缺少字段：${missing.join('、')}`);
  if (raw.length > 50000) throw new Error('每次最多导入 50,000 行，请分批导入');
  const orders = new Map<string, Order>();
  let summaryRows = 0, duplicateRows = 0;
  raw.forEach((cells, index) => {
    const row = Object.fromEntries(columns.map(([label, key]) => [key, text(cells[headers.indexOf(label)])])) as Order;
    if (/^(?:合计|总计|汇总)[:：]?$/.test(row.shop) && !row.sku && !row.order_no) { summaryRows++; return; }
    if (Object.values(row).every(value => !value)) return;
    try {
      if (!row.shop || !row.sku || !row.product_name) throw new Error('缺少店铺、货品编号或货品名称');
      for (const [label, key] of columns) {
        const cell = cells[headers.indexOf(label)];
        if (key === 'order_no' || key === 'sku' || key === 'tracking_no') {
          if (typeof cell === 'number' && !Number.isSafeInteger(cell)) throw new Error(`${label}精度丢失，请将此列设为文本后重新导出`);
        }
      }
      row.quantity = decimal(row.quantity, '货品数量', true);
      row.total_price = decimal(row.total_price, '货品成交总价');
      row.unit_price = decimal(row.unit_price, '货品成交价');
      row.ordered_at = dateValue(cells[headers.indexOf('下单时间')]);
      row.shipped_at = dateValue(cells[headers.indexOf('发货时间')]);
      row.source_key = row.order_no ? digest([row.shop, row.order_no, row.ordered_at, row.sku]) : digest(columns.map(([, key]) => row[key]));
      const prior = orders.get(row.source_key);
      if (prior) {
        if (JSON.stringify(prior) !== JSON.stringify(row)) throw new Error('同一店铺、原始单号、下单时间和货品编号存在不同明细，请核对源文件');
        duplicateRows++;
      } else orders.set(row.source_key, row);
    } catch (err) { throw new Error(`第 ${index + 2} 行：${err instanceof Error ? err.message : '数据错误'}`); }
  });
  if (!orders.size) throw new Error('未找到可导入的商品明细');
  return { orders: Array.from(orders.values()), summaryRows, duplicateRows };
}

