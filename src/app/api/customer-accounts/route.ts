import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/storage/database/supabase-client";

// GET /api/customer-accounts - 获取客户账号列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";

    let query = supabase
      .from("customer_accounts")
      .select("*")
      .order("created_at", { ascending: false });

    if (search) {
      query = query.or(
        `platform.ilike.%${search}%,shop_name.ilike.%${search}%,account.ilike.%${search}%,phone.ilike.%${search}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      console.error("查询客户账号失败:", error);
      return NextResponse.json({ error: "查询失败" }, { status: 500 });
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    console.error("获取客户账号列表失败:", error);
    return NextResponse.json({ error: "获取失败" }, { status: 500 });
  }
}

// POST /api/customer-accounts - 新增客户账号
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platform, shop_name, account, password, phone, login_url, notes } = body;

    if (!shop_name || !account) {
      return NextResponse.json(
        { error: "店铺名称和客服账号为必填项" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("customer_accounts")
      .insert([
        {
          platform: platform || null,
          shop_name,
          account,
          password: password || null,
          phone: phone || null,
          login_url: login_url || null,
          notes: notes || null,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("新增客户账号失败:", error);
      return NextResponse.json({ error: "新增失败" }, { status: 500 });
    }

    return NextResponse.json({ data, message: "新增成功" });
  } catch (error) {
    console.error("新增客户账号失败:", error);
    return NextResponse.json({ error: "新增失败" }, { status: 500 });
  }
}

// PUT /api/customer-accounts - 更新客户账号
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, platform, shop_name, account, password, phone, login_url, notes } = body;

    if (!id) {
      return NextResponse.json({ error: "缺少ID" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("customer_accounts")
      .update({
        platform: platform || null,
        shop_name,
        account,
        password: password || null,
        phone: phone || null,
        login_url: login_url || null,
        notes: notes || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("更新客户账号失败:", error);
      return NextResponse.json({ error: "更新失败" }, { status: 500 });
    }

    return NextResponse.json({ data, message: "更新成功" });
  } catch (error) {
    console.error("更新客户账号失败:", error);
    return NextResponse.json({ error: "更新失败" }, { status: 500 });
  }
}

// DELETE /api/customer-accounts - 删除客户账号
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "缺少ID" }, { status: 400 });
    }

    const { error } = await supabase
      .from("customer_accounts")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("删除客户账号失败:", error);
      return NextResponse.json({ error: "删除失败" }, { status: 500 });
    }

    return NextResponse.json({ message: "删除成功" });
  } catch (error) {
    console.error("删除客户账号失败:", error);
    return NextResponse.json({ error: "删除失败" }, { status: 500 });
  }
}
