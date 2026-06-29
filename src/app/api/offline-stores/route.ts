import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

const REMOTE_API_URL = 'https://gbj9svbd9d.coze.site/api/offline-stores';

// GET - 获取本地门店列表
export async function GET(request: NextRequest) {
  try {
    const { data, error } = await supabase
      .from('offline_stores')
      .select('*')
      .order('customer');

    if (error) throw error;

    return NextResponse.json({
      success: true,
      data: data || [],
      total: data?.length || 0
    });
  } catch (error) {
    console.error('获取门店列表失败:', error);
    return NextResponse.json(
      { success: false, error: '获取门店列表失败' },
      { status: 500 }
    );
  }
}

// POST - 从远程API同步门店数据
export async function POST() {
  try {
    // 从远程API获取数据
    const response = await fetch(REMOTE_API_URL);
    if (!response.ok) {
      throw new Error(`远程API返回错误: ${response.status}`);
    }

    const remoteData = await response.json();
    
    if (!remoteData.success || !remoteData.stores) {
      throw new Error('远程API返回数据格式错误');
    }

    const stores = remoteData.stores;
    const syncTime = new Date().toISOString();

    // 批量更新或插入数据
    for (const store of stores) {
      const { error } = await supabase
        .from('offline_stores')
        .upsert({
          customer: store.customer,
          amount: store.amount || 0,
          total_with_tax: store.total_with_tax || 0,
          quantity: store.quantity || 0,
          record_count: store.record_count || 0,
          last_sync_at: syncTime,
          updated_at: syncTime
        }, {
          onConflict: 'customer'
        });

      if (error) {
        console.error(`同步门店 ${store.customer} 失败:`, error);
      }
    }

    // 获取更新后的数据
    const { data: updatedData } = await supabase
      .from('offline_stores')
      .select('*')
      .order('customer');

    return NextResponse.json({
      success: true,
      message: '同步成功',
      syncTime,
      syncCount: stores.length,
      data: updatedData || []
    });
  } catch (error) {
    console.error('同步门店数据失败:', error);
    return NextResponse.json(
      { success: false, error: '同步门店数据失败' },
      { status: 500 }
    );
  }
}
