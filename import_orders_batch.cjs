const XLSX = require('xlsx');

// Excel日期转YYYY-MM-DD格式
function excelDateToString(num) {
  if (!num) return '';
  const date = new Date((num - 25569) * 86400 * 1000);
  return date.toISOString().split('T')[0];
}

const workbook = XLSX.readFile('/tmp/4月退货明细.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('开始导入', data.length, '条订单...');

async function importOrders() {
  let success = 0;
  let failed = 0;
  
  for (const row of data) {
    const order = {
      refund_date: excelDateToString(row['退款日期']),
      platform: row['平台'] || '',
      order_number: row['订单号'],
      customer_name: row['姓名'] || '',
      phone: row['电话'] || '',
      address: row['地址'] || '',
      refund_amount: row['退款金额'] || 0,
      after_sales_type: row['售后类型'] || '退货',
      after_sales_reason: row['售后原因'] || '',
      return_logistics: row['退回物流单号'] || '',
      arrival_date: excelDateToString(row['到仓日期']),
      model: row['型号'] || '',
      refund_status: row['退款状态'] || '待处理',
      sn_code: row['SN码'] || '',
      defective: row['副品'] || '',
      remark: row['备注'] || ''
    };
    
    try {
      const res = await fetch('http://localhost:5000/api/return', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      });
      const result = await res.json();
      if (result.success) {
        success++;
      } else {
        failed++;
        console.log('失败:', order.order_number, result);
      }
    } catch (e) {
      failed++;
      console.log('错误:', order.order_number, e.message);
    }
  }
  
  console.log('导入完成: 成功', success, '条, 失败', failed, '条');
}

importOrders();
