import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/storage/database/supabase-client";

// GET: 获取产品参数列表
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "20");

    let query = supabase
      .from("product_params")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (search) {
      query = query.ilike("product_name", `%${search}%`);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const result = await query;

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: result.data,
      total: result.count || 0,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("获取产品参数错误:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

// POST: 新增产品参数
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      product_name,
      length_cm,
      width_cm,
      height_cm,
      net_weight_kg,
      package_length_cm,
      package_width_cm,
      package_height_cm,
      gross_weight_kg,
      custom_params,
    } = body;

    if (!product_name) {
      return NextResponse.json({ error: "产品名称不能为空" }, { status: 400 });
    }

    const result = await supabase.from("product_params").insert({
      product_name,
      length_cm: length_cm || null,
      width_cm: width_cm || null,
      height_cm: height_cm || null,
      net_weight_kg: net_weight_kg || null,
      package_length_cm: package_length_cm || null,
      package_width_cm: package_width_cm || null,
      package_height_cm: package_height_cm || null,
      gross_weight_kg: gross_weight_kg || null,
      custom_params: custom_params || {},
    }).select();

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({ data: result.data[0], success: true });
  } catch (error) {
    console.error("新增产品参数错误:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

// PUT: 更新产品参数
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json({ error: "缺少ID" }, { status: 400 });
    }

    const result = await supabase
      .from("product_params")
      .update({
        ...updateData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select();

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({ data: result.data[0], success: true });
  } catch (error) {
    console.error("更新产品参数错误:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}

// DELETE: 删除产品参数
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "缺少ID" }, { status: 400 });
    }

    const result = await supabase.from("product_params").delete().eq("id", id);

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("删除产品参数错误:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}