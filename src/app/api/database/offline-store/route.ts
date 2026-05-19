import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 获取门店列表
export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ 
        success: false, 
        error: "数据库未配置" 
      }, { status: 500 });
    }

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";

    let query = supabase
      .from("offline_stores")
      .select("*")
      .order("created_at", { ascending: false });

    // 搜索条件
    if (search) {
      query = query.or(`name.ilike.%${search}%,contact_person.ilike.%${search}%,phone.ilike.%${search}%`);
    }

    // 状态筛选
    if (status && status !== "all") {
      query = query.eq("status", status);
    }

    const { data, error } = await query;

    if (error) {
      console.error("获取门店列表失败:", error);
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      data: data || [] 
    });
  } catch (error) {
    console.error("获取门店列表异常:", error);
    return NextResponse.json({ 
      success: false, 
      error: "服务器错误" 
    }, { status: 500 });
  }
}

// 新增门店
export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ 
        success: false, 
        error: "数据库未配置" 
      }, { status: 500 });
    }

    const body = await request.json();
    const { name, contact_person, phone, province, city, address, status, remarks } = body;

    if (!name) {
      return NextResponse.json({ 
        success: false, 
        error: "门店名称不能为空" 
      }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("offline_stores")
      .insert([{
        name,
        contact_person: contact_person || null,
        phone: phone || null,
        province: province || null,
        city: city || null,
        address: address || null,
        status: status || "active",
        remarks: remarks || null,
      }])
      .select()
      .single();

    if (error) {
      console.error("新增门店失败:", error);
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      data 
    });
  } catch (error) {
    console.error("新增门店异常:", error);
    return NextResponse.json({ 
      success: false, 
      error: "服务器错误" 
    }, { status: 500 });
  }
}

// 更新门店
export async function PUT(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ 
        success: false, 
        error: "数据库未配置" 
      }, { status: 500 });
    }

    const body = await request.json();
    const { id, name, contact_person, phone, province, city, address, status, remarks } = body;

    if (!id) {
      return NextResponse.json({ 
        success: false, 
        error: "门店ID不能为空" 
      }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("offline_stores")
      .update({
        name,
        contact_person: contact_person || null,
        phone: phone || null,
        province: province || null,
        city: city || null,
        address: address || null,
        status: status || "active",
        remarks: remarks || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("更新门店失败:", error);
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      data 
    });
  } catch (error) {
    console.error("更新门店异常:", error);
    return NextResponse.json({ 
      success: false, 
      error: "服务器错误" 
    }, { status: 500 });
  }
}

// 删除门店
export async function DELETE(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ 
        success: false, 
        error: "数据库未配置" 
      }, { status: 500 });
    }

    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ 
        success: false, 
        error: "门店ID不能为空" 
      }, { status: 400 });
    }

    const { error } = await supabase
      .from("offline_stores")
      .delete()
      .eq("id", id);

    if (error) {
      console.error("删除门店失败:", error);
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true 
    });
  } catch (error) {
    console.error("删除门店异常:", error);
    return NextResponse.json({ 
      success: false, 
      error: "服务器错误" 
    }, { status: 500 });
  }
}
