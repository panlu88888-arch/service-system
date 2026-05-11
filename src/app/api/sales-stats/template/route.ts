import * as XLSX from "xlsx";
import { NextResponse } from "next/server";

export async function GET() {
  // 创建工作簿
  const wb = XLSX.utils.book_new();
  
  // 创建示例数据
  const sampleData = [
    {
      "日期": "2025-01-15",
      "平台": "天猫",
      "型号": "黑色单键盘",
      "数量": 10,
      "均价": 299.00,
      "总价": 2990.00,
      "仓库": "广州仓",
      "客服备注": "示例备注"
    },
    {
      "日期": "2025-01-15",
      "平台": "天猫",
      "型号": "白色单键盘",
      "数量": 5,
      "均价": 299.00,
      "总价": 1495.00,
      "仓库": "广州仓",
      "客服备注": ""
    },
    {
      "日期": "2025-01-16",
      "平台": "京东POP",
      "型号": "黑色双键盘",
      "数量": 8,
      "均价": 499.00,
      "总价": 3992.00,
      "仓库": "深圳仓",
      "客服备注": ""
    }
  ];
  
  // 创建表头说明
  const headerNote = [
    { "说明": "销售订单管理批量导入模板" },
    { "说明": "" },
    { "说明": "【填写说明】" },
    { "说明": "1. 日期：必填，支持格式如 2025-01-15、2025/01/15、2025年01月15日" },
    { "说明": "2. 平台：必填，请填写系统中已配置的平台名称" },
    { "说明": "3. 型号：必填，请填写系统中已配置的产品型号" },
    { "说明": "4. 数量：选填，数字" },
    { "说明": "5. 均价：选填，数字，支持小数" },
    { "说明": "6. 总价：选填，系统会自动根据数量×均价计算" },
    { "说明": "7. 仓库：选填" },
    { "说明": "8. 客服备注：选填" },
    { "说明": "" },
    { "说明": "【注意事项】" },
    { "说明": "• 请勿修改表头名称" },
    { "说明": "• 日期、平台、型号为必填字段" },
    { "说明": "• 请删除示例数据后再上传" },
    { "说明": "" },
  ];
  
  // 创建表头行
  const headers = ["日期", "平台", "型号", "数量", "均价", "总价", "仓库", "客服备注"];
  
  // 合并数据
  const wsData = [
    ...headerNote.map(row => [row["说明"]]),
    headers,
    ...sampleData.map(row => [
      row["日期"],
      row["平台"],
      row["型号"],
      row["数量"],
      row["均价"],
      row["总价"],
      row["仓库"],
      row["客服备注"]
    ])
  ];
  
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  
  // 设置列宽
  ws['!cols'] = [
    { wch: 20 },  // 日期
    { wch: 15 },  // 平台
    { wch: 20 },  // 型号
    { wch: 10 },  // 数量
    { wch: 12 },  // 均价
    { wch: 12 },  // 总价
    { wch: 15 },  // 仓库
    { wch: 25 },  // 客服备注
  ];
  
  XLSX.utils.book_append_sheet(wb, ws, "销售订单管理导入");
  
  // 生成 Buffer
  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });
  
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=sales_stats_import_template.xlsx; filename*=UTF-8''sales_stats_import_template.xlsx",
    },
  });
}
