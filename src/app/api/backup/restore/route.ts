import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { backupDownloadPrefix, readMigratedBackup } from '@/lib/migrated-backups';
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const backupUrl = formData.get("backupUrl") as string | null;

    let uint8Array: Uint8Array;

    if (backupUrl) {
      const relativePath = backupUrl.startsWith(backupDownloadPrefix) && backupUrl.endsWith('/download')
        ? backupUrl.slice(backupDownloadPrefix.length, -'/download'.length)
        : '';
      if (!relativePath || !/^[A-Za-z0-9_-]+$/.test(relativePath)) {
        return NextResponse.json({ error: '请选择迁移后的历史备份，或上传备份文件' }, { status: 400 });
      }
      const backup = await readMigratedBackup(relativePath);
      if (!backup) {
        return NextResponse.json({ error: '找不到历史备份文件' }, { status: 404 });
      }
      uint8Array = new Uint8Array(backup.bytes);
    } else if (file) {
      // 从上传的文件读取
      const arrayBuffer = await file.arrayBuffer();
      uint8Array = new Uint8Array(arrayBuffer);
    } else {
      return NextResponse.json({ error: "请上传备份文件或提供备份URL" }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (workbook.xlsx as any).load(uint8Array);

    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "数据库连接失败" }, { status: 500 });
    }

    const results = {
      sales: 0,
      afterSales: 0,
      return: 0,
      replace: 0,
      cashback: 0,
      invoice: 0,
    };

    // 辅助函数：安全获取单元格值
    const getValue = (values: unknown[], index: number): string | null => {
      const v = values[index];
      if (v === undefined || v === null || v === "") return null;
      return String(v);
    };

    // 辅助函数：获取表头映射
    const getHeaderMapping = (sheet: ExcelJS.Worksheet): Map<string, number> => {
      const map = new Map<string, number>();
      const headerRow = sheet.getRow(1);
      headerRow.eachCell((cell, colNumber) => {
        const headerName = String(cell.value || "").trim();
        map.set(headerName, colNumber);
      });
      return map;
    };

    // 恢复销售订单
    const salesSheet = workbook.getWorksheet("销售订单");
    if (salesSheet) {
      const headerMap = getHeaderMapping(salesSheet);
      const records: Record<string, unknown>[] = [];
      
      salesSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            const id = `sales_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            records.push({
              id,
              date: getValue(values, headerMap.get("日期") || 1) || "",
              platform: getValue(values, headerMap.get("平台") || 2),
              model: getValue(values, headerMap.get("型号") || 3),
              quantity: getValue(values, headerMap.get("数量") || 4),
              avg_price: getValue(values, headerMap.get("均价") || 5),
              total_price: getValue(values, headerMap.get("总价") || 6),
              warehouse: getValue(values, headerMap.get("仓库") || 7),
              customer_service_note: getValue(values, headerMap.get("客服备注") || 8),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("sales_stats").insert(records);
        if (!error) results.sales = records.length;
        else console.error("Sales insert error:", error);
      }
    }

    // 恢复售后订单
    const afterSalesSheet = workbook.getWorksheet("售后订单");
    if (afterSalesSheet) {
      const headerMap = getHeaderMapping(afterSalesSheet);
      const records: Record<string, unknown>[] = [];
      
      afterSalesSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            const id = `as_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            records.push({
              id,
              date: getValue(values, headerMap.get("日期") || headerMap.get("登记日期") || 1) || "",
              order_no: getValue(values, headerMap.get("订单编号") || 2) || "",
              customer_name: getValue(values, headerMap.get("客户姓名") || headerMap.get("姓名") || 3),
              phone: getValue(values, headerMap.get("电话") || 4),
              address: getValue(values, headerMap.get("地址") || 5),
              price: getValue(values, headerMap.get("价格") || headerMap.get("订单金额") || 6),
              after_sales_type: getValue(values, headerMap.get("售后类型") || 7),
              after_sales_reason: getValue(values, headerMap.get("售后原因") || 8),
              platform: getValue(values, headerMap.get("平台") || 9),
              return_logistics_no: getValue(values, headerMap.get("退回物流") || headerMap.get("退回物流单号") || 10),
              model: getValue(values, headerMap.get("型号") || 11),
              special_note: getValue(values, headerMap.get("备注") || 12),
              customer_service_note: getValue(values, headerMap.get("客服备注") || 13),
              delivery_time: getValue(values, headerMap.get("发货时间") || 14),
              recorder: getValue(values, headerMap.get("录入员") || 15),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("after_sales_orders").insert(records);
        if (!error) results.afterSales = records.length;
        else console.error("AfterSales insert error:", error);
      }
    }

    // 恢复退货订单
    const returnSheet = workbook.getWorksheet("退货订单");
    if (returnSheet) {
      const headerMap = getHeaderMapping(returnSheet);
      const records: Record<string, unknown>[] = [];
      
      returnSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            const id = `ret_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            records.push({
              id,
              date: getValue(values, headerMap.get("退款日期") || 1) || "",
              platform: getValue(values, headerMap.get("购货平台") || headerMap.get("平台") || 2) || "",
              order_no: getValue(values, headerMap.get("订单号") || headerMap.get("订单编号") || 3) || "",
              customer_name: getValue(values, headerMap.get("客户姓名") || headerMap.get("姓名") || 4),
              phone: getValue(values, headerMap.get("电话") || 5),
              address: getValue(values, headerMap.get("地址") || 6),
              refund_amount: getValue(values, headerMap.get("退款金额") || 7),
              after_sales_type: getValue(values, headerMap.get("售后类型") || 8),
              return_reason: getValue(values, headerMap.get("售后原因") || 9),
              special_note: getValue(values, headerMap.get("备注") || 10),
              return_logistics_no: getValue(values, headerMap.get("退回物流单号") || headerMap.get("退回物流") || 11),
              arrival_date: getValue(values, headerMap.get("到仓日期") || 12),
              model: getValue(values, headerMap.get("型号") || 13),
              defective: getValue(values, headerMap.get("副品") || 14),
              sn_code: getValue(values, headerMap.get("SN码") || 15),
              refund_status: getValue(values, headerMap.get("退款状态") || 16),
              recorder: getValue(values, headerMap.get("录入员") || 17),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("return_orders").insert(records);
        if (!error) results.return = records.length;
        else console.error("Return insert error:", error);
      }
    }

    // 恢复补发订单
    const replaceSheet = workbook.getWorksheet("补发订单");
    if (replaceSheet) {
      const headerMap = getHeaderMapping(replaceSheet);
      const records: Record<string, unknown>[] = [];
      
      replaceSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            const id = `rep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            records.push({
              id,
              date: getValue(values, headerMap.get("日期") || 1) || "",
              order_no: getValue(values, headerMap.get("订单编号") || headerMap.get("订单号") || 2) || "",
              customer_name: getValue(values, headerMap.get("客户姓名") || headerMap.get("姓名") || 3),
              phone: getValue(values, headerMap.get("电话") || 4),
              address: getValue(values, headerMap.get("地址") || 5),
              platform: getValue(values, headerMap.get("平台") || 6),
              model: getValue(values, headerMap.get("型号") || 7),
              original_model: getValue(values, headerMap.get("原型号") || 8),
              replace_model: getValue(values, headerMap.get("换货型号") || 9),
              replace_quantity: getValue(values, headerMap.get("换货数量") || 10),
              after_sales_type: getValue(values, headerMap.get("售后类型") || 11),
              replace_reason: getValue(values, headerMap.get("售后原因") || 12),
              new_logistics_no: getValue(values, headerMap.get("寄出快递单号") || 13),
              old_logistics_no: getValue(values, headerMap.get("退回单号") || 14),
              delivery_date: getValue(values, headerMap.get("出库日期") || 15),
              special_note: getValue(values, headerMap.get("备注") || 16),
              recorder: getValue(values, headerMap.get("录入员") || 17),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("replace_orders").insert(records);
        if (!error) results.replace = records.length;
        else console.error("Replace insert error:", error);
      }
    }

    // 恢复返现订单
    const cashbackSheet = workbook.getWorksheet("返现订单");
    if (cashbackSheet) {
      const headerMap = getHeaderMapping(cashbackSheet);
      const records: Record<string, unknown>[] = [];
      
      cashbackSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            const id = `cb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            records.push({
              id,
              date: getValue(values, headerMap.get("登记日期") || 1) || "",
              platform: getValue(values, headerMap.get("平台") || 2) || "",
              order_no: getValue(values, headerMap.get("订单号") || headerMap.get("订单编号") || 3) || "",
              customer_name: getValue(values, headerMap.get("姓名") || headerMap.get("客户姓名") || 4),
              price: getValue(values, headerMap.get("订单价格") || 5),
              cashback_reason: getValue(values, headerMap.get("返现原因") || 6),
              cashback_amount: getValue(values, headerMap.get("返现金额") || 7),
              cashback_account: getValue(values, headerMap.get("返现账号") || 8),
              cashback_date: getValue(values, headerMap.get("返现日期") || 9),
              recorder: getValue(values, headerMap.get("录入员") || 10),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("cashback_orders").insert(records);
        if (!error) results.cashback = records.length;
        else console.error("Cashback insert error:", error);
      }
    }

    // 恢复发票订单
    const invoiceSheet = workbook.getWorksheet("发票订单");
    if (invoiceSheet) {
      const headerMap = getHeaderMapping(invoiceSheet);
      const records: Record<string, unknown>[] = [];
      
      invoiceSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            records.push({
              date: getValue(values, headerMap.get("登记日期") || 1) || "",
              platform: getValue(values, headerMap.get("平台") || 2) || "",
              order_no: getValue(values, headerMap.get("订单号") || headerMap.get("订单编号") || 3) || "",
              model: getValue(values, headerMap.get("型号") || 4),
              invoice_amount: getValue(values, headerMap.get("开票金额") || 5),
              invoice_info: getValue(values, headerMap.get("发票抬头") || 6),
              email: getValue(values, headerMap.get("邮箱号") || 7),
              invoice_date: getValue(values, headerMap.get("开票日期") || 8),
              customer_service_note: getValue(values, headerMap.get("客服备注") || 9),
              recorder: getValue(values, headerMap.get("录入员") || 10),
            });
          }
        }
      });

      if (records.length > 0) {
        const { error } = await supabase.from("invoice_orders").insert(records);
        if (!error) results.invoice = records.length;
        else console.error("Invoice insert error:", error);
      }
    }

    return NextResponse.json({
      success: true,
      message: "数据恢复成功",
      results,
    });
  } catch (error) {
    console.error("Restore error:", error);
    return NextResponse.json(
      { error: "数据恢复失败: " + (error as Error).message },
      { status: 500 }
    );
  }
}
