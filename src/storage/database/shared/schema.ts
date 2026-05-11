import { pgTable, serial, timestamp, index, unique, varchar, boolean, jsonb, foreignKey, text } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

// gen_random_uuid 是 PostgreSQL 内置函数
const genUuid = sql`gen_random_uuid()`;

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 发票订单管理表
export const invoiceOrders = pgTable("invoice_orders", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),                    // 登记日期
	platform: varchar({ length: 50 }),                 // 平台
	orderNo: varchar("order_no", { length: 100 }),    // 订单号
	model: varchar({ length: 100 }),                   // 型号
	invoiceAmount: varchar("invoice_amount", { length: 50 }), // 开票金额
	invoiceInfo: text("invoice_info"),                 // 开票信息
	email: varchar({ length: 100 }),                  // 邮箱号
	invoiceDate: varchar("invoice_date", { length: 20 }), // 开票日期
	customerServiceNote: varchar("customer_service_note", { length: 1000 }), // 客服备注
	recorder: varchar({ length: 50 }),                // 录入员
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("invoice_orders_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("invoice_orders_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("invoice_orders_order_no_idx").using("btree", table.orderNo.asc().nullsLast().op("text_ops")),
	index("invoice_orders_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
]);

export const users = pgTable("users", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	username: varchar({ length: 50 }).notNull(),
	password: varchar({ length: 255 }).notNull(),
	displayName: varchar("display_name", { length: 100 }).notNull(),
	email: varchar({ length: 255 }),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("users_username_idx").using("btree", table.username.asc().nullsLast().op("text_ops")),
	unique("users_username_key").on(table.username),
]);

export const roles = pgTable("roles", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	name: varchar({ length: 50 }).notNull(),
	description: varchar({ length: 255 }),
	permissions: jsonb().default([]).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("roles_name_key").on(table.name),
]);

export const userRoles = pgTable("user_roles", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	userId: varchar("user_id", { length: 36 }).notNull(),
	roleId: varchar("role_id", { length: 36 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("user_roles_role_id_idx").using("btree", table.roleId.asc().nullsLast().op("text_ops")),
	index("user_roles_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_roles_user_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.roleId],
			foreignColumns: [roles.id],
			name: "user_roles_role_id_fkey"
		}).onDelete("cascade"),
	unique("user_roles_user_id_role_id_key").on(table.userId, table.roleId),
]);

export const afterSalesOrders = pgTable("after_sales_orders", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),
	platform: varchar({ length: 50 }),
	orderNo: varchar("order_no", { length: 100 }),
	customerName: varchar("customer_name", { length: 100 }),
	phone: varchar({ length: 50 }),
	address: varchar({ length: 255 }),
	price: varchar({ length: 50 }),
	afterSalesType: varchar("after_sales_type", { length: 20 }),
	afterSalesReason: varchar("after_sales_reason", { length: 500 }),
	returnLogisticsNo: varchar("return_logistics_no", { length: 100 }),
	specialNote: varchar("special_note", { length: 500 }),
	model: varchar({ length: 100 }),
	deliveryTime: varchar("delivery_time", { length: 50 }),
	recorder: varchar({ length: 50 }),
	customerServiceNote: varchar("customer_service_note", { length: 1000 }),
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("after_sales_orders_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("after_sales_orders_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("after_sales_orders_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "after_sales_orders_user_id_fkey"
		}),
]);

export const returnOrders = pgTable("return_orders", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),
	platform: varchar({ length: 50 }),
	orderNo: varchar("order_no", { length: 100 }),
	customerName: varchar("customer_name", { length: 100 }),
	phone: varchar({ length: 50 }),
	address: varchar({ length: 255 }),
	price: varchar({ length: 50 }),
	returnReason: varchar("return_reason", { length: 500 }),
	returnLogisticsNo: varchar("return_logistics_no", { length: 100 }),
	refundAmount: varchar("refund_amount", { length: 50 }),
	refundStatus: varchar("refund_status", { length: 20 }).default('待处理'),
	specialNote: varchar("special_note", { length: 500 }),
	model: varchar({ length: 100 }),
	recorder: varchar({ length: 50 }),
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("return_orders_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("return_orders_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("return_orders_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "return_orders_user_id_fkey"
		}),
]);

export const replaceOrders = pgTable("replace_orders", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),
	platform: varchar({ length: 50 }),
	orderNo: varchar("order_no", { length: 100 }),
	customerName: varchar("customer_name", { length: 100 }),
	phone: varchar({ length: 50 }),
	address: varchar({ length: 255 }),
	price: varchar({ length: 50 }),
	replaceReason: varchar("replace_reason", { length: 500 }),
	newLogisticsNo: varchar("new_logistics_no", { length: 100 }),
	oldLogisticsNo: varchar("old_logistics_no", { length: 100 }),
	replaceStatus: varchar("replace_status", { length: 20 }).default('待处理'),
	specialNote: varchar("special_note", { length: 500 }),
	model: varchar({ length: 100 }),
	recorder: varchar({ length: 50 }),
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("replace_orders_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("replace_orders_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("replace_orders_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "replace_orders_user_id_fkey"
		}),
]);

export const todoTasks = pgTable("todo_tasks", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	platform: varchar({ length: 50 }),
	orderNo: varchar("order_no", { length: 100 }),
	taskContent: varchar("task_content", { length: 500 }),
	isCompleted: boolean("is_completed").default(false).notNull(),
	createdBy: varchar("created_by", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("todo_tasks_is_completed_idx").using("btree", table.isCompleted.asc().nullsLast().op("boolean_ops")),
	index("todo_tasks_created_by_idx").using("btree", table.createdBy.asc().nullsLast().op("text_ops")),
]);

// 返现订单管理表
export const cashbackOrders = pgTable("cashback_orders", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),                    // 登记日期
	platform: varchar({ length: 50 }),               // 平台
	orderNo: varchar("order_no", { length: 100 }),    // 订单号
	customerName: varchar("customer_name", { length: 100 }), // 姓名
	price: varchar({ length: 50 }),                  // 订单价格
	cashbackReason: varchar("cashback_reason", { length: 500 }), // 返现原因
	cashbackAmount: varchar("cashback_amount", { length: 50 }), // 返现金额
	cashbackAccount: varchar("cashback_account", { length: 100 }), // 返现账号
	cashbackDate: varchar("cashback_date", { length: 20 }), // 返现日期
	chatScreenshot: text("chat_screenshot"), // 聊天凭证（base64）
	recorder: varchar({ length: 50 }),               // 录入员
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("cashback_orders_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("cashback_orders_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("cashback_orders_order_no_idx").using("btree", table.orderNo.asc().nullsLast().op("text_ops")),
	index("cashback_orders_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
]);

// 销售订单管理表
export const salesStats = pgTable("sales_stats", {
	id: varchar({ length: 36 }).default(genUuid).primaryKey().notNull(),
	date: varchar({ length: 20 }),           // 日期
	platform: varchar({ length: 50 }),      // 平台
	model: varchar({ length: 100 }),         // 型号
	quantity: varchar({ length: 20 }),       // 数量
	avgPrice: varchar("avg_price", { length: 20 }),  // 均价
	totalPrice: varchar("total_price", { length: 20 }), // 总价
	warehouse: varchar({ length: 50 }),      // 仓库
	customerServiceNote: varchar("customer_service_note", { length: 1000 }), // 客服备注
	recorder: varchar({ length: 50 }),     // 录入员
	userId: varchar("user_id", { length: 36 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("sales_stats_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
	index("sales_stats_platform_idx").using("btree", table.platform.asc().nullsLast().op("text_ops")),
	index("sales_stats_model_idx").using("btree", table.model.asc().nullsLast().op("text_ops")),
	index("sales_stats_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
]);
