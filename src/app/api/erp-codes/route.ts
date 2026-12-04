import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/storage/database/supabase-client";

export async function GET() {
  try {
    if (!supabase) {
      return NextResponse.json({ data: [] });
    }
    const { data, error } = await supabase
      .from("erp_codes")
      .select("*")
      .order("erp_code", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data || [] });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: "数据库未配置" }, { status: 500 });
    }
    const body = await request.json();
    const { erp_code, name, short_name, product_type } = body;
    if (product_type !== undefined && !["", "主品", "副品"].includes(product_type)) {
      return NextResponse.json({ error: "类型必须为主品、副品或未分类" }, { status: 400 });
    }
    if (typeof erp_code !== "string" || typeof name !== "string" || typeof short_name !== "string" || !erp_code.trim() || !name.trim() || !short_name.trim() || erp_code.trim() === short_name.trim()) {
      return NextResponse.json({ error: "请填写实际简称，简称不可与 ERP 编码相同" }, { status: 400 });
    }

    if (!erp_code || !name || !short_name) {
      return NextResponse.json(
        { error: "ERP编码、名称和简称为必填项" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("erp_codes")
      .insert([{ erp_code, name, short_name, product_type: product_type ?? "" }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

