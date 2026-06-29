import { NextResponse } from 'next/server';

const API_URL = 'https://gbj9svbd9d.coze.site/api/offline-stores';

export async function GET() {
  try {
    const response = await fetch(API_URL, {
      headers: {
        'Accept': 'application/json',
      },
      next: { revalidate: 0 }, // 不缓存，每次获取最新数据
    });

    if (!response.ok) {
      throw new Error(`API responded with status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Failed to fetch offline stores:', error);
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        query: { year: null, month: null, customer: null },
        summary: {
          total_records: 0,
          total_quantity: 0,
          total_amount: 0,
          total_with_tax: 0,
          customer_count: 0,
        },
        stores: [],
      },
      { status: 500 }
    );
  }
}
