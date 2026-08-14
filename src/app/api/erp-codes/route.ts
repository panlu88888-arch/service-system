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
    const { erp_code, name, short_name } = body;

    if (!erp_code || !name || !short_name) {
      return NextResponse.json(
        { error: "ERP编码、名称和简称为必填项" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("erp_codes")
      .insert([{ erp_code, name, short_name }])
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
