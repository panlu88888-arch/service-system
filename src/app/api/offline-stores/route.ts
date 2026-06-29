import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const response = await fetch('https://gbj9svbd9d.coze.site/api/offline-stores', {
      cache: 'no-store',
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return NextResponse.json(data.stores || []);
  } catch (error) {
    console.error('获取线下门店数据失败:', error);
    return NextResponse.json(
      { success: false, error: '获取数据失败', stores: [] },
      { status: 500 }
    );
  }
}
