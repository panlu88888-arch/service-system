import { NextRequest, NextResponse } from "next/server";

// 代理外部API请求，解决跨域问题
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get("search") || "";

    // 外部API地址 - 请替换为实际的API地址
    const externalApiUrl = process.env.OFFLINE_STORE_API_URL || "https://your-domain.com/api/offline-stores";

    // 构建请求URL
    const url = new URL(externalApiUrl);
    if (search) {
      url.searchParams.append("search", search);
    }

    // 发起请求
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        // 如果需要认证，可以添加认证头
        // "Authorization": `Bearer ${process.env.OFFLINE_STORE_API_TOKEN}`,
      },
    });

    if (!response.ok) {
      throw new Error(`外部API请求失败: ${response.status}`);
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      data: Array.isArray(data) ? data : (data.data || []),
    });
  } catch (error) {
    console.error("获取线下门店数据失败:", error);
    return NextResponse.json(
      {
        success: false,
        error: "获取数据失败",
        data: [],
      },
      { status: 500 }
    );
  }
}
