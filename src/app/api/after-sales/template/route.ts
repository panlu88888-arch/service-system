import { NextResponse } from "next/server";

export async function GET() {
  const template = `日期,购货平台,订单编号,客户姓名,电话,地址,价格,售后类型,售后原因,退回物流单号,特殊备注,型号,录入员
2024-01-15,天猫,ORD001,张三,13800138000,北京市朝阳区XX路1号,299.00,退款,商品破损,SF123456789,客户要求,Model-X,管理员
2024-01-15,京东POP,ORD002,李四,13900139000,上海市浦东新区XX路2号,399.00,换货,尺寸不对,,需要换大码,Model-Y,管理员
2024-01-16,抖音,ORD003,王五,13700137000,广州市天河区XX路3号,199.00,维修,功能异常,YTO987654321,,Model-Z,管理员
2024-01-16,拼多多视感店,ORD004,赵六,13600136000,深圳市南山区XX路4号,499.00,拒收退回,7天无理由,,已拆封,Model-W,管理员`;

  return new NextResponse(template, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=售后订单导入模板.csv",
    },
  });
}
