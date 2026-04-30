const XLSX = require('xlsx');

// Excel日期转YYYY-MM-DD格式（支持多种格式）
function parseDate(value) {
  if (!value) return '';
  
  // 如果是数字（Excel日期序列号）
  if (typeof value === 'number') {
    const date = new Date((value - 25569) * 86400 * 1000);
    return date.toISOString().split('T')[0];
  }
  
  // 如果是字符串
  if (typeof value === 'string') {
    // 尝试解析中文日期格式：2025年12月29日
    let match = value.match(/(\d{4})[年\/-](\d{1,2})[月\/-](\d{1,2})/);
    if (match) {
      return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    }
    // 尝试解析短格式：25/12/29 或 2025/12/29
    match = value.match(/(\d{2,4})[\/](\d{1,2})[\/](\d{1,2})/);
    if (match) {
      let year = match[1];
      if (year.length === 2) year = '20' + year;
      return `${year}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    }
    // 如果已经是 YYYY-MM-DD 格式
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      return value.substring(0, 10);
    }
  }
  
  return String(value);
}

const workbook = XLSX.readFile('/tmp/4月退货明细.xlsx');
const sheetName = workbook.SheetNames[0];
const worksheet = workbook.Sheets[sheetName];
const data = XLSX.utils.sheet_to_json(worksheet);

console.log('开始导入', data.length, '条订单（修复日期格式）...');

async function importOrders() {
  // 先获取总数
  const countRes = await fetch('http://localhost:5000/api/return?limit=1');
  const countData = await countRes.json();
  console.log('当前总数:', countData.total);
  
  // 删除现有退货订单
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
    // 跳过没有订单号的数据
    if (!row['订单号']) continue;
    
    const order = {
      refund_date: parseDate(row['退款日期']),
      platform: row['平台'] || '',
      order_no: String(row['订单号']),
      customer_name: row['姓名'] || '',
      phone: String(row['电话'] || ''),
      address: row['地址'] || '',
      refund_amount: Number(row['退款金额']) || 0,
      after_sales_type: row['售后类型'] || '退货',
      return_reason: row['售后原因'] || '',
      return_logistics_no: row['退回物流单号'] || '',
      arrival_date: parseDate(row['到仓日期']),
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
