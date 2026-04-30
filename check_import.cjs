const XLSX = require('xlsx');

function excelDateToString(num) {
  if (!num) return '';
  const date = new Date((num - 25569) * 86400 * 1000);
  return date.toISOString().split('T')[0];
}

const workbook = XLSX.readFile('/tmp/4月退货明细.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('检查前5行的备注字段:');
data.slice(0, 5).forEach((row, i) => {
  console.log(`行${i+1}: 订单号=${row['订单号']}, 备注=${row['备注']}, 类型=${typeof row['备注']}`);
});
