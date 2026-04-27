import { sql } from "drizzle-orm";
import { pgTable, varchar, timestamp, boolean, jsonb, index } from "drizzle-orm/pg-core";

// 用户表
export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    username: varchar("username", { length: 50 }).notNull().unique(),
    password: varchar("password", { length: 255 }).notNull(),
    displayName: varchar("display_name", { length: 100 }).notNull(),
    email: varchar("email", { length: 255 }),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("users_username_idx").on(table.username)]
);

// 角色表
export const roles = pgTable(
  "roles",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    name: varchar("name", { length: 50 }).notNull().unique(),
    description: varchar("description", { length: 255 }),
    permissions: jsonb("permissions").default(sql`'[]'::jsonb`).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  }
);

// 用户角色关联表
export const userRoles = pgTable(
  "user_roles",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id, { onDelete: "cascade" }),
    roleId: varchar("role_id", { length: 36 }).notNull().references(() => roles.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("user_roles_user_id_idx").on(table.userId),
    index("user_roles_role_id_idx").on(table.roleId),
  ]
);

// 售后订单表
export const afterSalesOrders = pgTable(
  "after_sales_orders",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    date: varchar("date", { length: 20 }),
    platform: varchar("platform", { length: 50 }),
    orderNo: varchar("order_no", { length: 100 }),
    customerName: varchar("customer_name", { length: 100 }),
    phone: varchar("phone", { length: 50 }),
    address: varchar("address", { length: 255 }),
    price: varchar("price", { length: 50 }),
    afterSalesType: varchar("after_sales_type", { length: 20 }),
    afterSalesReason: varchar("after_sales_reason", { length: 500 }),
    returnLogisticsNo: varchar("return_logistics_no", { length: 100 }),
    specialNote: varchar("special_note", { length: 500 }),
    model: varchar("model", { length: 100 }),
    deliveryTime: varchar("delivery_time", { length: 50 }),
    recorder: varchar("recorder", { length: 50 }),
    userId: varchar("user_id", { length: 36 }).references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("after_sales_orders_date_idx").on(table.date),
    index("after_sales_orders_platform_idx").on(table.platform),
    index("after_sales_orders_user_id_idx").on(table.userId),
  ]
);

// 退货订单表
export const returnOrders = pgTable(
  "return_orders",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    date: varchar("date", { length: 20 }),
    platform: varchar("platform", { length: 50 }),
    orderNo: varchar("order_no", { length: 100 }),
    customerName: varchar("customer_name", { length: 100 }),
    phone: varchar("phone", { length: 50 }),
    address: varchar("address", { length: 255 }),
    price: varchar("price", { length: 50 }),
    returnReason: varchar("return_reason", { length: 500 }),
    returnLogisticsNo: varchar("return_logistics_no", { length: 100 }),
    refundAmount: varchar("refund_amount", { length: 50 }),
    refundStatus: varchar("refund_status", { length: 20 }).default("待处理"),
    specialNote: varchar("special_note", { length: 500 }),
    model: varchar("model", { length: 100 }),
    recorder: varchar("recorder", { length: 50 }),
    userId: varchar("user_id", { length: 36 }).references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("return_orders_date_idx").on(table.date),
    index("return_orders_platform_idx").on(table.platform),
    index("return_orders_user_id_idx").on(table.userId),
  ]
);

// 补寄换货订单表
export const replaceOrders = pgTable(
  "replace_orders",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    date: varchar("date", { length: 20 }),
    platform: varchar("platform", { length: 50 }),
    orderNo: varchar("order_no", { length: 100 }),
    customerName: varchar("customer_name", { length: 100 }),
    phone: varchar("phone", { length: 50 }),
    address: varchar("address", { length: 255 }),
    price: varchar("price", { length: 50 }),
    replaceReason: varchar("replace_reason", { length: 500 }),
    newLogisticsNo: varchar("new_logistics_no", { length: 100 }),
    oldLogisticsNo: varchar("old_logistics_no", { length: 100 }),
    replaceStatus: varchar("replace_status", { length: 20 }).default("待处理"),
    specialNote: varchar("special_note", { length: 500 }),
    model: varchar("model", { length: 100 }),
    recorder: varchar("recorder", { length: 50 }),
    userId: varchar("user_id", { length: 36 }).references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("replace_orders_date_idx").on(table.date),
    index("replace_orders_platform_idx").on(table.platform),
    index("replace_orders_user_id_idx").on(table.userId),
  ]
);
