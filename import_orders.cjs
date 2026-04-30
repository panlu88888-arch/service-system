const XLSX = require('xlsx');

const workbook = XLSX.readFile('/tmp/4月退货明细.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('总行数:', data.length);
console.log('列名:', JSON.stringify(Object.keys(data[0] || {})));
console.log('前2行示例:');
console.log(JSON.stringify(data.slice(0, 2), null, 2));
