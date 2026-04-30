const XLSX = require('xlsx');

const workbook = XLSX.readFile('/tmp/4月退货明细_new.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('所有列名（逐字符分析）:');
Object.keys(data[0]).forEach((col, i) => {
  console.log(`${i+1}. "${col}" (长度:${col.length}, charCodes:${[...col].map(c=>c.charCodeAt(0)).join(',')})`);
});

// 查找包含"备"的列
console.log('\n包含"备"的列:');
Object.keys(data[0]).forEach(col => {
  if (col.includes('备')) console.log(`"${col}"`);
});

// 显示有备注的行
console.log('\n检查所有行的备注列:');
let hasRemark = false;
data.forEach((row, i) => {
  const cols = Object.keys(row);
  cols.forEach(col => {
    if (col.includes('备注') && row[col]) {
      hasRemark = true;
      console.log(`行${i+1}: ${col}="${row[col]}"`);
    }
  });
});
if (!hasRemark) console.log('没有找到任何备注内容');

