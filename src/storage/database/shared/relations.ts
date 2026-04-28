import { relations } from "drizzle-orm/relations";
import { users, userRoles, roles, afterSalesOrders, returnOrders, replaceOrders } from "./schema";

export const userRolesRelations = relations(userRoles, ({one}) => ({
	user: one(users, {
		fields: [userRoles.userId],
		references: [users.id]
	}),
	role: one(roles, {
		fields: [userRoles.roleId],
		references: [roles.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	userRoles: many(userRoles),
	afterSalesOrders: many(afterSalesOrders),
	returnOrders: many(returnOrders),
	replaceOrders: many(replaceOrders),
}));

export const rolesRelations = relations(roles, ({many}) => ({
	userRoles: many(userRoles),
}));

export const afterSalesOrdersRelations = relations(afterSalesOrders, ({one}) => ({
	user: one(users, {
		fields: [afterSalesOrders.userId],
		references: [users.id]
	}),
}));

export const returnOrdersRelations = relations(returnOrders, ({one}) => ({
	user: one(users, {
		fields: [returnOrders.userId],
		references: [users.id]
	}),
}));

export const replaceOrdersRelations = relations(replaceOrders, ({one}) => ({
	user: one(users, {
		fields: [replaceOrders.userId],
		references: [users.id]
	}),
}));