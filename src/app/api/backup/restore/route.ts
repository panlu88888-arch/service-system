import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const backupUrl = formData.get("backupUrl") as string | null;

    let uint8Array: Uint8Array;

    if (backupUrl) {
      // 从URL下载备份文件
      const response = await fetch(backupUrl);
      if (!response.ok) {
        return NextResponse.json({ error: "下载备份文件失败" }, { status: 400 });
      }
      const arrayBuffer = await response.arrayBuffer();
      uint8Array = new Uint8Array(arrayBuffer);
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

    // 恢复销售订单
    const salesSheet = workbook.getWorksheet("销售订单管理");
    if (salesSheet) {
      const records: Record<string, unknown>[] = [];
      salesSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 1) {
            records.push({
              date: String(values[1] || ""),
              platform: String(values[2] || ""),
              model: String(values[3] || ""),
              quantity: String(values[4] || ""),
              avg_price: values[5] ? String(values[5]) : null,
              total_price: values[6] ? String(values[6]) : null,
              warehouse: values[7] ? String(values[7]) : null,
              customer_service_note: values[8] ? String(values[8]) : null,
              recorder: values[9] ? String(values[9]) : null,
            });
          }
        }
      });

      if (records.length > 0) {
        // 生成唯一ID
        const recordsWithId = records.map(r => ({
          ...r,
          id: `sales_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        }));
        const { error } = await supabase.from("sales_stats").insert(recordsWithId);
        if (!error) results.sales = records.length;
        else console.error("Sales insert error:", error);
      }
    }

    // 恢复售后订单
    const afterSalesSheet = workbook.getWorksheet("售后订单");
    if (afterSalesSheet) {
      const records: Record<string, unknown>[] = [];
      afterSalesSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 3) {
            records.push({
              date: String(values[2] || ""),  // 登记日期
              platform: String(values[3] || ""),
              order_no: String(values[4] || ""),
              customer_name: String(values[5] || ""),
              phone: values[6] ? String(values[6]) : null,
              address: values[7] ? String(values[7]) : null,
              price: values[8] ? String(values[8]) : null,
              after_sales_type: values[9] ? String(values[9]) : null,
              after_sales_reason: values[10] ? String(values[10]) : null,
              special_note: values[11] ? String(values[11]) : null,
              return_logistics_no: values[12] ? String(values[12]) : null,
              model: values[13] ? String(values[13]) : null,
              defective: values[14] ? String(values[14]) : null,
              customer_service_note: values[15] ? String(values[15]) : null,
              delivery_time: values[16] ? String(values[16]) : null,
              recorder: values[17] ? String(values[17]) : null,
            });
          }
        }
      });

      if (records.length > 0) {
        const recordsWithId = records.map(r => ({
          ...r,
          id: `as_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        }));
        const { error } = await supabase.from("after_sales_orders").insert(recordsWithId);
        if (!error) results.afterSales = records.length;
        else console.error("AfterSales insert error:", error);
      }
    }

    // 恢复退货订单
    const returnSheet = workbook.getWorksheet("退货订单");
    if (returnSheet) {
      const records: Record<string, unknown>[] = [];
      returnSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 3) {
            records.push({
              date: String(values[1] || ""),
              platform: String(values[2] || ""),
              order_no: String(values[3] || ""),
              customer_name: values[4] ? String(values[4]) : null,
              phone: values[5] ? String(values[5]) : null,
              address: values[6] ? String(values[6]) : null,
              refund_amount: values[7] ? String(values[7]) : null,
              after_sales_type: values[8] ? String(values[8]) : null,
              return_reason: values[9] ? String(values[9]) : null,
              special_note: values[10] ? String(values[10]) : null,
              return_logistics_no: values[11] ? String(values[11]) : null,
              arrival_date: values[12] ? String(values[12]) : null,
              model: values[13] ? String(values[13]) : null,
              defective: values[14] ? String(values[14]) : null,
              sn_code: values[15] ? String(values[15]) : null,
              refund_status: values[16] ? String(values[16]) : null,
            });
          }
        }
      });

      if (records.length > 0) {
        const recordsWithId = records.map(r => ({
          ...r,
          id: `ret_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        }));
        const { error } = await supabase.from("return_orders").insert(recordsWithId);
        if (!error) results.return = records.length;
        else console.error("Return insert error:", error);
      }
    }

    // 恢复补发订单
    const replaceSheet = workbook.getWorksheet("补发订单");
    if (replaceSheet) {
      const records: Record<string, unknown>[] = [];
      replaceSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 2) {
            records.push({
              platform: String(values[1] || ""),
              order_no: String(values[2] || ""),
              customer_name: values[3] ? String(values[3]) : null,
              phone: values[4] ? String(values[4]) : null,
              address: values[5] ? String(values[5]) : null,
              model: values[6] ? String(values[6]) : null,
              defective: values[7] ? String(values[7]) : null,
              after_sales_type: values[8] ? String(values[8]) : null,
              replace_reason: values[9] ? String(values[9]) : null,
              new_logistics_no: values[10] ? String(values[10]) : null,
              delivery_date: values[11] ? String(values[11]) : null,
              special_note: values[12] ? String(values[12]) : null,
              recorder: values[13] ? String(values[13]) : null,
              old_logistics_no: values[14] ? String(values[14]) : null,
            });
          }
        }
      });

      if (records.length > 0) {
        const recordsWithId = records.map(r => ({
          ...r,
          id: `rep_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        }));
        const { error } = await supabase.from("replace_orders").insert(recordsWithId);
        if (!error) results.replace = records.length;
        else console.error("Replace insert error:", error);
      }
    }

    // 恢复返现订单
    const cashbackSheet = workbook.getWorksheet("返现订单");
    if (cashbackSheet) {
      const records: Record<string, unknown>[] = [];
      cashbackSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 3) {
            records.push({
              date: String(values[1] || ""),
              platform: String(values[2] || ""),
              order_no: String(values[3] || ""),
              customer_name: values[4] ? String(values[4]) : null,
              price: values[5] ? String(values[5]) : null,
              cashback_reason: values[6] ? String(values[6]) : null,
              cashback_amount: values[7] ? String(values[7]) : null,
              cashback_account: values[8] ? String(values[8]) : null,
              cashback_date: values[9] ? String(values[9]) : null,
              chat_screenshot: values[10] ? String(values[10]) : null,
              recorder: values[11] ? String(values[11]) : null,
            });
          }
        }
      });

      if (records.length > 0) {
        const recordsWithId = records.map(r => ({
          ...r,
          id: `cb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        }));
        const { error } = await supabase.from("cashback_orders").insert(recordsWithId);
        if (!error) results.cashback = records.length;
        else console.error("Cashback insert error:", error);
      }
    }

    // 恢复发票订单
    const invoiceSheet = workbook.getWorksheet("发票订单");
    if (invoiceSheet) {
      const records: Record<string, unknown>[] = [];
      invoiceSheet.eachRow((row, rowNum) => {
        if (rowNum > 1) {
          const values = row.values as unknown[];
          if (values && values.length > 3) {
            records.push({
              date: String(values[1] || ""),
              platform: String(values[2] || ""),
              order_no: String(values[3] || ""),
              model: values[4] ? String(values[4]) : null,
              invoice_amount: values[5] ? String(values[5]) : null,
              invoice_info: values[6] ? String(values[6]) : null,
              email: values[7] ? String(values[7]) : null,
              invoice_date: values[8] ? String(values[8]) : null,
              customer_service_note: values[9] ? String(values[9]) : null,
              recorder: values[10] ? String(values[10]) : null,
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
