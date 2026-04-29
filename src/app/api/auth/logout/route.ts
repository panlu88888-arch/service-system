import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST() {
  const supabase = getSupabaseClient();

  try {
    // Get token from cookie
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    if (token && supabase) {
      // Delete token from database
      await supabase
        .from("user_tokens")
        .delete()
        .eq("token", token);
    }

    // Clear cookie
    cookieStore.delete("auth_token");

    return NextResponse.json({ success: true, message: "登出成功" });
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ success: false, error: "登出失败" }, { status: 500 });
  }
}
