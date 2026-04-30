const XLSX = require('xlsx');
const workbook = XLSX.readFile('/tmp/4月退货明细_new.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);
console.log('Excel列名:', Object.keys(data[0]));
console.log('总行数:', data.length);
console.log('第一行数据:', JSON.stringify(data[0], null, 2));
