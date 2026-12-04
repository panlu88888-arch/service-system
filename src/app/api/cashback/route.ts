import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import { queryTable, insertRecord } from "@/storage/database/memory-store";

export interface CashbackOrder {
  id: string;
  date: string;
  platform: string;
  order_no: string;
  customer_name: string;
  price: string;
  cashback_reason: string;
  cashback_amount: string;
  cashback_account: string;
  cashback_date: string;
  account_set: string;
  chat_screenshot: string;
  recorder: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const compact = searchParams.get("view") === "list";
  const listColumns = "id,date,platform,order_no,customer_name,price,cashback_reason,cashback_amount,cashback_account,cashback_date,account_set,recorder,user_id,created_at,updated_at";
  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "20");

  try {
    const supabase = getSupabaseClient();
    
    if (supabase) {
      // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
      const allData: any[] = [];
      let from = 0;
      const fetchPageSize = 1000;

      while (true) {
        let query = supabase
          .from("cashback_orders")
          .select(compact ? listColumns : "*", { count: "exact" })
          .order("id")
          .range(from, from + fetchPageSize - 1);

        // Apply filters
        if (platform) {
          query = query.eq("platform", platform);
        }
        if (startDate) {
          query = query.gte("date", startDate);
        }
        if (endDate) {
          query = query.lte("date", endDate);
        }
        if (search) {
          query = query.or(
            `order_no.ilike.%${search}%,customer_name.ilike.%${search}%,cashback_account.ilike.%${search}%,cashback_reason.ilike.%${search}%`
          );
        }

        const { data, error, count } = await query;

        if (error) throw error;

        if (!data || data.length === 0) {
          // 第一页就为空，使用 count 作为总数
          if (from === 0) {
            return NextResponse.json({
              data: [],
              total: count || 0,
              page,
              pageSize,
            });
          }
          break;
        }

        allData.push(...data);

        if (data.length < fetchPageSize) {
          break;
        }

        from += fetchPageSize;
      }

      // 按 cashback_date 排序（空日期排最前），有日期的按返现日期降序
      let sortedData = [...allData].sort((a, b) => {
        const dateA = a.cashback_date ? new Date(a.cashback_date).getTime() : 0;
        const dateB = b.cashback_date ? new Date(b.cashback_date).getTime() : 0;
        // 空日期排最前面，有日期的排后面
        if (!dateA && !dateB) {
          // 都没有返现日期，按登记日期降序
          const regA = a.date ? new Date(a.date).getTime() : 0;
          const regB = b.date ? new Date(b.date).getTime() : 0;
          return regB - regA;
        }
        if (!dateA) return -1;  // A没有日期，排前面
        if (!dateB) return 1;   // B没有日期，排前面
        // 都有日期，按返现日期降序（最新的在前）
        return dateB - dateA;
      });

      // 排序后再分页
      const total = sortedData.length;
      const pageFrom = (page - 1) * pageSize;
      const pageTo = pageFrom + pageSize;
      const paginatedData = sortedData.slice(pageFrom, pageTo);

      let rows = paginatedData;
      if (compact && rows.length) {
        const { data: attachments, error } = await supabase.from("cashback_orders").select("id")
          .in("id", rows.map((row) => row.id)).not("chat_screenshot", "is", null).neq("chat_screenshot", "");
        if (error) throw error;
        const attachedIds = new Set(attachments.map(({ id }) => id));
        rows = rows.map((row) => ({ ...row, has_screenshot: attachedIds.has(row.id) }));
      }
      return NextResponse.json({
        data: rows,
        total,
        page,
        pageSize,
      });
    } else {
      // Memory store fallback
      const { data: allData, error } = await queryTable<CashbackOrder>("cashback_orders");

      if (error) throw error;

      let filtered = allData || [];

      // Apply filters
      if (platform) {
        filtered = filtered.filter((item) => item.platform === platform);
      }
      if (startDate) {
        filtered = filtered.filter((item) => item.date >= startDate);
      }
      if (endDate) {
        filtered = filtered.filter((item) => item.date <= endDate);
      }
      if (search) {
        const lowerSearch = search.toLowerCase();
        filtered = filtered.filter(
          (item) =>
            item.order_no?.toLowerCase().includes(lowerSearch) ||
            item.customer_name?.toLowerCase().includes(lowerSearch) ||
            item.cashback_account?.toLowerCase().includes(lowerSearch) ||
            item.cashback_reason?.toLowerCase().includes(lowerSearch)
        );
      }

      // Sort by cashback_date (空日期排最前，有日期的按返现日期降序)
      filtered.sort((a, b) => {
        const dateA = a.cashback_date ? new Date(a.cashback_date).getTime() : 0;
        const dateB = b.cashback_date ? new Date(b.cashback_date).getTime() : 0;
        // 空日期排最前面
        if (!dateA && !dateB) {
          // 都没有返现日期，按登记日期降序
          const regA = a.date ? new Date(a.date).getTime() : 0;
          const regB = b.date ? new Date(b.date).getTime() : 0;
          return regB - regA;
        }
        if (!dateA) return -1;  // A没有日期，排前面
        if (!dateB) return 1;   // B没有日期，排前面
        // 都有日期，按返现日期降序（最新的在前）
        return dateB - dateA;
      });

      // Pagination
      const total = filtered.length;
      const paginatedData = filtered.slice((page - 1) * pageSize, page * pageSize);

      return NextResponse.json({
        data: compact ? paginatedData.map(({ chat_screenshot, ...row }) => ({ ...row, has_screenshot: Boolean(chat_screenshot) })) : paginatedData,
        total,
        page,
        pageSize,
      });
    }
  } catch (error: any) {
    console.error("[CashbackOrders GET] Error:", error);
    return NextResponse.json({ error: error.message || "获取数据失败" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const newOrder: Partial<CashbackOrder> = {
      id: uuidv4(),
      date: body.date || "",
      platform: body.platform || "",
      order_no: body.order_no || "",
      customer_name: body.customer_name || "",
      price: body.price || "",
      cashback_reason: body.cashback_reason || "",
      cashback_amount: body.cashback_amount || "",
      cashback_account: body.cashback_account || "",
      cashback_date: body.cashback_date || "",
      account_set: body.account_set || "",
      chat_screenshot: body.chat_screenshot || "",
      recorder: body.recorder || "",
      user_id: body.user_id || "",
      created_at: now,
      updated_at: now,
    };

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { data, error } = await supabase
        .from("cashback_orders")
        .insert(newOrder)
        .select()
        .single();

      if (error) throw error;

      return NextResponse.json({ data, message: "添加成功" });
    } else {
      const { data, error } = await insertRecord("cashback_orders", newOrder as any);

      if (error) throw error;

      return NextResponse.json({ data, message: "添加成功" });
    }
  } catch (error: any) {
    console.error("[CashbackOrders POST] Error:", error);
    return NextResponse.json({ error: error.message || "添加失败" }, { status: 500 });
  }
}
