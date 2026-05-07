import { NextResponse } from "next/server";
import { queryTable } from "@/storage/database/supabase-client";

export async function GET() {
  try {
    const orders = await queryTable("return_orders");
    
    if (!orders || orders.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          minDate: "",
          maxDate: "",
        },
      });
    }
    
    // 获取所有到仓日期
    const arrivalDates = orders
      .map((order: any) => order.arrival_date)
      .filter((date: string | null) => date);
    
    if (arrivalDates.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          minDate: "",
          maxDate: "",
        },
      });
    }
    
    // 排序获取最小和最大日期
    const sortedDates = arrivalDates.sort();
    
    return NextResponse.json({
      success: true,
      data: {
        minDate: sortedDates[0],
        maxDate: sortedDates[sortedDates.length - 1],
      },
    });
  } catch (error) {
    console.error("[Return Arrival Date Range] Error:", error);
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500 });
  }
}
