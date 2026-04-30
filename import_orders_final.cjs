const XLSX = require('xlsx');

// Excel日期转YYYY-MM-DD格式
function excelDateToString(num) {
  if (!num) return '';
  // Excel日期序列号
  const date = new Date((num - 25569) * 86400 * 1000);
  return date.toISOString().split('T')[0];
}

const workbook = XLSX.readFile('/tmp/4月退货明细.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('开始导入', data.length, '条订单...');

async function importOrders() {
  // 获取总数并删除旧数据
  const countRes = await fetch('http://localhost:5000/api/return?limit=1');
  const countData = await countRes.json();
  if (countData.total > 0) {
    const listRes = await fetch('http://localhost:5000/api/return?limit=' + countData.total);
    const listData = await listRes.json();
    const ids = listData.data.map(o => o.id);
    if (ids.length > 0) {
      await fetch('http://localhost:5000/api/return/batch-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });
      console.log('已删除旧数据');
    }
  }

  let success = 0;
  let failed = 0;

  for (const row of data) {
    if (!row['订单号']) continue;
    
    const order = {
      date: excelDateToString(row['退款日期']),  // 使用 date 字段
      platform: row['平台'] || '',
      order_no: String(row['订单号']),
      customer_name: row['姓名'] || '',
      phone: String(row['电话'] || ''),
      address: row['地址'] || '',
      refund_amount: Number(row['退款金额']) || 0,
      after_sales_type: row['售后类型'] || '退货',
      return_reason: row['售后原因'] || '',
      return_logistics_no: row['退回物流单号'] || '',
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
        console.log('失败:', order.order_no, result.error);
      }
    } catch (e) {
      failed++;
      console.log('错误:', order.order_no, e.message);
    }
  }
  
  console.log('导入完成: 成功', success, '条, 失败', failed, '条');
}

importOrders();
