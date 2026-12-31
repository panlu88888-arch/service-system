import { NextResponse } from "next/server";

const STORES_URL = "https://yunying.shiganneibu.com/api/stores/public";

interface Store {
  id: number;
  brand: string;
  name: string;
  address: string;
  region: string | null;
  notes: string | null;
}

function isStore(value: unknown): value is Store {
  if (!value || typeof value !== "object") return false;
  const store = value as Partial<Store>;
  return Number.isSafeInteger(store.id) && typeof store.brand === "string" &&
    typeof store.name === "string" && typeof store.address === "string" &&
    (store.region === null || typeof store.region === "string") && (store.notes === null || typeof store.notes === "string");
}

export async function GET() {
  try {
    const response = await fetch(STORES_URL, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Store source returned HTTP ${response.status}`);
    const result = await response.json();
    if (result?.success !== true || !Array.isArray(result.stores) || !result.stores.every(isStore)) {
      throw new Error("Unexpected store source response");
    }
    const stores = (result.stores as Store[]).map(({ id, brand, name, address, region, notes }) => ({
      id, brand, name, address, region: region ?? "", notes,
    }));
    return NextResponse.json({ success: true, data: stores }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[Offline Stores]", error);
    return NextResponse.json({ success: false, error: "暂时无法从运营系统获取门店数据" }, { status: 502 });
  }
}
