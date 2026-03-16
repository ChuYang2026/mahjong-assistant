import { pgTable, index, unique, varchar, boolean, timestamp, serial, foreignKey, text, integer } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const users = pgTable("users", {
	id: varchar({ length: 36 }).default(gen_random_uuid()).primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	passwordHash: varchar("password_hash", { length: 255 }).notNull(),
	role: varchar({ length: 20 }).default('user').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("users_email_idx").using("btree", table.email.asc().nullsLast().op("text_ops")),
	unique("users_email_unique").on(table.email),
]);

export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const licenseActivations = pgTable("license_activations", {
	id: varchar({ length: 36 }).default(gen_random_uuid()).primaryKey().notNull(),
	licenseId: varchar("license_id", { length: 36 }).notNull(),
	deviceIdHash: varchar("device_id_hash", { length: 128 }).notNull(),
	ipAddress: varchar("ip_address", { length: 45 }),
	userAgent: text("user_agent"),
	action: varchar({ length: 20 }).notNull(),
	status: varchar({ length: 20 }).notNull(),
	errorMessage: text("error_message"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("license_activations_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("license_activations_license_id_idx").using("btree", table.licenseId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.licenseId],
			foreignColumns: [licenses.id],
			name: "license_activations_license_id_licenses_id_fk"
		}),
]);

export const licenses = pgTable("licenses", {
	id: varchar({ length: 36 }).default(gen_random_uuid()).primaryKey().notNull(),
	code: varchar({ length: 32 }).notNull(),
	licenseType: varchar("license_type", { length: 20 }).notNull(),
	durationDays: integer("duration_days").notNull(),
	createdBy: varchar("created_by", { length: 36 }).notNull(),
	isUsed: boolean("is_used").default(false).notNull(),
	usedAt: timestamp("used_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("licenses_code_idx").using("btree", table.code.asc().nullsLast().op("text_ops")),
	index("licenses_created_by_idx").using("btree", table.createdBy.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "licenses_created_by_users_id_fk"
		}),
	unique("licenses_code_unique").on(table.code),
]);

export const devices = pgTable("devices", {
	id: varchar({ length: 36 }).default(gen_random_uuid()).primaryKey().notNull(),
	deviceIdHash: varchar("device_id_hash", { length: 128 }).notNull(),
	deviceIdEncrypted: text("device_id_encrypted"),
	licenseId: varchar("license_id", { length: 36 }).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true, mode: 'string' }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	lastActiveAt: timestamp("last_active_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("devices_device_id_hash_idx").using("btree", table.deviceIdHash.asc().nullsLast().op("text_ops")),
	index("devices_license_id_idx").using("btree", table.licenseId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.licenseId],
			foreignColumns: [licenses.id],
			name: "devices_license_id_licenses_id_fk"
		}),
]);
