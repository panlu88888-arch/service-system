import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { v4 as uuidv4 } from "uuid";

// Supabase 客户端配置
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
// 优先使用 service role key 以绕过 RLS
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "";

// 创建 Supabase 客户端
let supabase: SupabaseClient;

if (supabaseUrl && supabaseKey) {
  const directRest = process.env.SUPABASE_REST_DIRECT === '1';
  supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: directRest ? {
      fetch: (input, init) => {
        const url = new URL(String(input));
        url.pathname = url.pathname.replace(/^\/rest\/v1(?=\/)/, '');
        return fetch(url, init);
      },
    } : undefined,
  });
} else {
  supabase = null as unknown as SupabaseClient;
}

// 兼容旧代码的导出
export function getSupabaseClient() {
  return supabase;
}

export { supabase };
export const supabaseAdmin = supabase;

// ============ 通用数据库操作函数 ============

export async function queryTable<T = Record<string, unknown>>(
  tableName: string,
  filters?: Record<string, unknown>
): Promise<T[]> {
  if (!supabase) {
    console.warn("Supabase client not initialized");
    return [];
  }

  try {
    // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
    const allRecords: T[] = [];
    let from = 0;
    const pageSize = 1000;

    while (true) {
      let query = supabase
        .from(tableName)
        .select("*", { count: "exact" })
        .range(from, from + pageSize - 1);

      if (filters) {
        for (const [key, value] of Object.entries(filters)) {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        }
      }

      const { data, error } = await query;

      if (error) {
        console.error(`Query ${tableName} error:`, error);
        return [];
      }

      if (!data || data.length === 0) {
        break;
      }

      allRecords.push(...(data as T[]));

      if (data.length < pageSize) {
        break;
      }

      from += pageSize;
    }

    return allRecords;
  } catch (error) {
    console.error(`Query ${tableName} error:`, error);
    return [];
  }
}

export async function insertRecord(
  tableName: string,
  record: Record<string, unknown>
): Promise<{ success: boolean; error?: string; id?: string }> {
  if (!supabase) {
    console.warn("Supabase client not initialized");
    return { success: false, error: "Database not initialized" };
  }

  try {
    const { data, error } = await supabase
      .from(tableName)
      .insert(record)
      .select()
      .single();

    if (error) {
      console.error(`Insert ${tableName} error:`, error);
      return { success: false, error: error.message };
    }

    return { success: true, id: data?.id };
  } catch (error) {
    console.error(`Insert ${tableName} error:`, error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function updateRecord(
  tableName: string,
  id: string,
  updates: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) {
    console.warn("Supabase client not initialized");
    return { success: false, error: "Database not initialized" };
  }

  try {
    const { error } = await supabase
      .from(tableName)
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      console.error(`Update ${tableName} error:`, error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error(`Update ${tableName} error:`, error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function deleteRecord(
  tableName: string,
  filter: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) {
    console.warn("Supabase client not initialized");
    return { success: false, error: "Database not initialized" };
  }

  try {
    let query = supabase.from(tableName).delete();

    for (const [key, value] of Object.entries(filter)) {
      query = query.eq(key, value);
    }

    const { error } = await query;

    if (error) {
      console.error(`Delete ${tableName} error:`, error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    console.error(`Delete ${tableName} error:`, error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}
