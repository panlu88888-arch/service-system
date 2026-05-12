// In-memory storage for development/testing
// This will be replaced by actual Supabase integration in production

// Use global to persist across module reloads in development
const g = global as any;
if (!g.__afterSalesOrdersStore) {
  g.__afterSalesOrdersStore = undefined;
}
if (!g.__returnOrdersStore) {
  g.__returnOrdersStore = undefined;
}
if (!g.__replaceOrdersStore) {
  g.__replaceOrdersStore = undefined;
}
if (!g.__cashbackOrdersStore) {
  g.__cashbackOrdersStore = undefined;
}
if (!g.__invoiceOrdersStore) {
  g.__invoiceOrdersStore = undefined;
}
if (!g.__systemConfigStore) {
  g.__systemConfigStore = undefined;
}

// System Config interface
export interface SystemConfig {
  id: string;
  key: string;
  value: string;
  created_at: string;
}

export interface User {
  id: string;
  username: string;
  password: string;
  display_name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: string;
  name: string;
  permissions: string[];
  description: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role_id: string;
}

export interface AfterSalesOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  after_sales_type: string | null;
  after_sales_reason: string | null;
  return_logistics_no: string | null;
  special_note: string | null;
  model: string | null;
  defective: string | null; // 副品：是/否
  delivery_time: string | null;
  recorder: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReturnOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  return_reason: string | null;
  return_logistics_no: string | null;
  refund_amount: string | null;
  refund_status: string | null;
  special_note: string | null;
  model: string | null;
  recorder: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReplaceOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  replace_reason: string | null;
  old_logistics_no: string | null;
  new_logistics_no: string | null;
  replace_status: string | null;
  special_note: string | null;
  model: string | null;
  recorder: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesStats {
  id: string;
  date: string;
  platform: string;
  model: string;
  quantity: string;
  avg_price: string;
  total_price: string;
  warehouse: string;
  customer_service_note: string;
  recorder: string;
  created_at: string;
  updated_at: string;
}

// Initialize with default data
const now = new Date().toISOString();

const defaultUsers: User[] = [
  {
    id: "user-admin",
    username: "admin",
    password: "admin123",
    display_name: "管理员",
    email: "admin@example.com",
    is_active: true,
    created_at: now,
    updated_at: now,
  },
];

const defaultRoles: Role[] = [
  { id: "role-admin", name: "admin", permissions: ["all"], description: "系统管理员" },
  { id: "role-manager", name: "manager", permissions: ["read", "write", "export"], description: "经理" },
  { id: "role-user", name: "user", permissions: ["read"], description: "普通用户" },
];

const defaultUserRoles: UserRole[] = [
  { id: "ur-1", user_id: "user-admin", role_id: "role-admin" },
];

// In-memory stores using Maps with string keys
class SimpleStore {
  private items: Map<string, Record<string, unknown>> = new Map();

  constructor(initialItems: Record<string, unknown>[] = []) {
    initialItems.forEach((item) => this.items.set(item.id as string, item));
  }

  getAll(): Record<string, unknown>[] {
    return Array.from(this.items.values());
  }

  getById(id: string): Record<string, unknown> | undefined {
    return this.items.get(id);
  }

  create(item: Record<string, unknown>): Record<string, unknown> {
    this.items.set(item.id as string, item);
    return item;
  }

  update(id: string, updates: Record<string, unknown>): Record<string, unknown> | undefined {
    const existing = this.items.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...updates };
    this.items.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.items.delete(id);
  }

  findByField(field: string, value: unknown): Record<string, unknown> | undefined {
    return Array.from(this.items.values()).find((item) => item[field] === value);
  }

  filterByField(field: string, value: unknown): Record<string, unknown>[] {
    return Array.from(this.items.values()).filter((item) => item[field] === value);
  }
}

// Create stores
export const usersStore = new SimpleStore(defaultUsers as unknown as Record<string, unknown>[]);
export const rolesStore = new SimpleStore(defaultRoles as unknown as Record<string, unknown>[]);
export const userRolesStore = new SimpleStore(defaultUserRoles as unknown as Record<string, unknown>[]);
// Create stores - use global to persist across hot reloads
if (!g.__afterSalesOrdersStore) {
  g.__afterSalesOrdersStore = new SimpleStore();
}
if (!g.__returnOrdersStore) {
  g.__returnOrdersStore = new SimpleStore();
}
if (!g.__replaceOrdersStore) {
  g.__replaceOrdersStore = new SimpleStore();
}
if (!g.__cashbackOrdersStore) {
  g.__cashbackOrdersStore = new SimpleStore();
}
if (!g.__invoiceOrdersStore) {
  g.__invoiceOrdersStore = new SimpleStore();
}
if (!g.__salesStatsStore) {
  g.__salesStatsStore = new SimpleStore();
}
if (!g.__systemConfigStore) {
  g.__systemConfigStore = new SimpleStore();
}
if (!g.__backupHistoryStore) {
  g.__backupHistoryStore = new SimpleStore();
}
export const afterSalesOrdersStore = g.__afterSalesOrdersStore;
export const returnOrdersStore = g.__returnOrdersStore;
export const replaceOrdersStore = g.__replaceOrdersStore;
export const cashbackOrdersStore = g.__cashbackOrdersStore;
export const invoiceOrdersStore = g.__invoiceOrdersStore;
export const salesStatsStore = g.__salesStatsStore;
export const systemConfigStore = g.__systemConfigStore;
export const backupHistoryStore = g.__backupHistoryStore;

// Helper functions for querying
export async function queryTable<T = Record<string, unknown>>(
  table: string,
  options?: {
    select?: string;
    eq?: { column: string; value: string };
    order?: { column: string; ascending?: boolean };
    range?: { from: number; to: number };
  }
): Promise<{ data: T[] | null; error: Error | null }> {
  try {
    let store: SimpleStore | null = null;

    switch (table) {
      case "users":
        store = usersStore;
        break;
      case "roles":
        store = rolesStore;
        break;
      case "user_roles":
        store = userRolesStore;
        break;
      case "after_sales_orders":
        store = afterSalesOrdersStore;
        break;
      case "return_orders":
        store = returnOrdersStore;
        break;
      case "replace_orders":
        store = replaceOrdersStore;
        break;
      case "cashback_orders":
        store = cashbackOrdersStore;
        break;
      case "invoice_orders":
        store = invoiceOrdersStore;
        break;
      case "sales_stats":
        store = salesStatsStore;
        break;
      case "system_config":
        store = systemConfigStore;
        break;
      case "backup_history":
        store = backupHistoryStore;
        break;
      default:
        return { data: null, error: new Error(`Unknown table: ${table}`) };
    }

    let results = store!.getAll() as T[];
    console.log(`[QueryTable] Table: ${table}, Results count: ${results.length}`);

    // Apply eq filter
    if (options?.eq) {
      const { column, value } = options.eq;
      results = results.filter((item: T) => {
        const itemAny = item as unknown as Record<string, unknown>;
        return itemAny[column] === value;
      });
    }

    // Apply range
    if (options?.range) {
      const { from, to } = options.range;
      results = results.slice(from, to + 1);
    }

    // Return single item or array based on query
    return { data: results, error: null };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}

export async function insertRecord(
  table: string,
  record: Record<string, unknown>
): Promise<{ data: Record<string, unknown>; error: Error | null }> {
  try {
    let store: SimpleStore | null = null;

    switch (table) {
      case "users":
        store = usersStore;
        break;
      case "roles":
        store = rolesStore;
        break;
      case "user_roles":
        store = userRolesStore;
        break;
      case "after_sales_orders":
        store = afterSalesOrdersStore;
        break;
      case "return_orders":
        store = returnOrdersStore;
        break;
      case "replace_orders":
        store = replaceOrdersStore;
        break;
      case "cashback_orders":
        store = cashbackOrdersStore;
        break;
      case "sales_stats":
        store = salesStatsStore;
        break;
      case "system_config":
        store = systemConfigStore;
        break;
      default:
        return { data: record, error: new Error(`Unknown table: ${table}`) };
    }

    store!.create(record);
    console.log(`[InsertRecord] Table: ${table}, ID: ${record.id}, Store size after: ${store!.getAll().length}`);
    return { data: record, error: null };
  } catch (err) {
    return { data: record, error: err as Error };
  }
}

export async function deleteRecords(
  table: string,
  ids: string[]
): Promise<{ success: boolean; error: Error | null }> {
  try {
    let store: SimpleStore | null = null;

    switch (table) {
      case "users":
        store = usersStore;
        break;
      case "roles":
        store = rolesStore;
        break;
      case "after_sales_orders":
        store = afterSalesOrdersStore;
        break;
      case "return_orders":
        store = returnOrdersStore;
        break;
      case "replace_orders":
        store = replaceOrdersStore;
        break;
      case "cashback_orders":
        store = cashbackOrdersStore;
        break;
      case "sales_stats":
        store = salesStatsStore;
        break;
      case "system_config":
        store = systemConfigStore;
        break;
      default:
        return { success: false, error: new Error(`Unknown table: ${table}`) };
    }

    const sizeBefore = store!.getAll().length;
    ids.forEach((id) => store!.delete(id));
    const sizeAfter = store!.getAll().length;
    console.log(`[DeleteRecords] Table: ${table}, Deleted: ${sizeBefore - sizeAfter}, IDs: ${ids.join(", ")}`);
    return { success: true, error: null };
  } catch (err) {
    return { success: false, error: err as Error };
  }
}

export async function updateRecord(
  table: string,
  filters: Record<string, string>,
  updates: Record<string, unknown>
): Promise<{ data: Record<string, unknown> | null; error: Error | null }> {
  try {
    let store: SimpleStore | null = null;

    switch (table) {
      case "users":
        store = usersStore;
        break;
      case "after_sales_orders":
        store = afterSalesOrdersStore;
        break;
      case "return_orders":
        store = returnOrdersStore;
        break;
      case "replace_orders":
        store = replaceOrdersStore;
        break;
      case "cashback_orders":
        store = cashbackOrdersStore;
        break;
      case "sales_stats":
        store = salesStatsStore;
        break;
      case "roles":
        store = rolesStore;
        break;
      default:
        return { data: null, error: new Error(`Cannot update table: ${table}`) };
    }

    // Find the item
    const items = store!.getAll();
    const item = items.find((i) => {
      for (const [key, value] of Object.entries(filters)) {
        if (i[key] !== value) return false;
      }
      return true;
    });

    if (!item) {
      return { data: null, error: new Error("Item not found") };
    }

    const updated = store!.update(item.id as string, updates);
    return { data: updated || null, error: null };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}

export async function deleteRecord(
  table: string,
  filters: Record<string, string>
): Promise<{ success: boolean; error: Error | null }> {
  try {
    let store: SimpleStore | null = null;

    switch (table) {
      case "users":
        store = usersStore;
        break;
      case "after_sales_orders":
        store = afterSalesOrdersStore;
        break;
      case "return_orders":
        store = returnOrdersStore;
        break;
      case "replace_orders":
        store = replaceOrdersStore;
        break;
      case "cashback_orders":
        store = cashbackOrdersStore;
        break;
      case "sales_stats":
        store = salesStatsStore;
        break;
      case "system_config":
        store = systemConfigStore;
        break;
      default:
        return { success: false, error: new Error(`Cannot delete from table: ${table}`) };
    }

    const items = store!.getAll();
    const item = items.find((i) => {
      for (const [key, value] of Object.entries(filters)) {
        if (i[key] !== value) return false;
      }
      return true;
    });

    if (!item) {
      return { success: false, error: new Error("Item not found") };
    }

    const deleted = store!.delete(item.id as string);
    return { success: deleted, error: null };
  } catch (err) {
    return { success: false, error: err as Error };
  }
}

// Export for compatibility
export function getSupabaseClient() {
  return null;
}
