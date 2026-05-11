import * as XLSX from "xlsx";

export async function GET() {
  const templateData = [
    ["登记日期", "平台", "订单号", "姓名", "订单价格", "返现原因", "返现金额", "返现账号", "返现日期", "账套", "聊天凭证", "录入员"],
    ["2025-05-01", "天猫", "TB20250501001", "张三", "1299", "好评返现", "50", "支付宝123456", "2025-05-05", "常州视感", "", "客服A"],
    ["2025-05-02", "抖音", "DY20250502001", "李四", "999", "晒图返现", "30", "微信wx123456", "2025-05-06", "常州格势", "", "客服B"],
    ["2025-05-03", "拼多多旗舰店", "PDD20250503001", "王五", "1599", "好评返现", "60", "支付宝654321", "2025-05-07", "深圳视感", "", "客服C"],
  ];

  const ws = XLSX.utils.aoa_to_sheet(templateData);
  
  // 设置列宽
  ws['!cols'] = [
    { wch: 12 }, // 登记日期
    { wch: 14 }, // 平台
    { wch: 18 }, // 订单号
    { wch: 10 }, // 姓名
    { wch: 12 }, // 订单价格
    { wch: 12 }, // 返现原因
    { wch: 10 }, // 返现金额
    { wch: 18 }, // 返现账号
    { wch: 12 }, // 返现日期
    { wch: 12 }, // 账套
    { wch: 15 }, // 聊天凭证
    { wch: 10 }, // 录入员
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "返现订单");

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=cashback_template.xlsx",
    },
  });
}
