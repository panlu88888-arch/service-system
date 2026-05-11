import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET() {
  const supabase = getSupabaseClient();

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (!token) {
      return NextResponse.json({ success: true, data: null });
    }

    if (!supabase) {
      return NextResponse.json({ success: true, data: null });
    }

    // Verify token
    const { data: tokens, error } = await supabase
      .from("user_tokens")
      .select("user_id, expires_at")
      .eq("token", token)
      .single();

    if (error || !tokens) {
      cookieStore.delete("auth_token");
      return NextResponse.json({ success: true, data: null });
    }

    // Check expiration
    if (new Date(tokens.expires_at) < new Date()) {
      await supabase.from("user_tokens").delete().eq("token", token);
      cookieStore.delete("auth_token");
      return NextResponse.json({ success: true, data: null });
    }

    // Get user
    const { data: user } = await supabase
      .from("users")
      .select("id, username, role")
      .eq("id", tokens.user_id)
      .single();

    // Get user with role
    let roleName = user?.role || "user";
    
    // Get role name from user_roles table if exists
    const { data: userRoles } = await supabase
      .from("user_roles")
      .select("role_id")
      .eq("user_id", tokens.user_id)
      .single();
    
    if (userRoles?.role_id) {
      const { data: role } = await supabase
        .from("roles")
        .select("name")
        .eq("id", userRoles.role_id)
        .single();
      if (role?.name) {
        roleName = role.name;
      }
    }

    return NextResponse.json({ 
      success: true, 
      data: {
        id: user?.id,
        username: user?.username,
        role: { name: roleName }
      }
    });
  } catch (error) {
    console.error("Session error:", error);
    return NextResponse.json({ success: false, error: "获取会话失败" }, { status: 500 });
  }
}
