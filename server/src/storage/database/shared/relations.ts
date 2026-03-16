import { relations } from "drizzle-orm/relations";
import { licenses, licenseActivations, users, devices } from "./schema";

export const licenseActivationsRelations = relations(licenseActivations, ({one}) => ({
	license: one(licenses, {
		fields: [licenseActivations.licenseId],
		references: [licenses.id]
	}),
}));

export const licensesRelations = relations(licenses, ({one, many}) => ({
	licenseActivations: many(licenseActivations),
	user: one(users, {
		fields: [licenses.createdBy],
		references: [users.id]
	}),
	devices: many(devices),
}));

export const usersRelations = relations(users, ({many}) => ({
	licenses: many(licenses),
}));

export const devicesRelations = relations(devices, ({one}) => ({
	license: one(licenses, {
		fields: [devices.licenseId],
		references: [licenses.id]
	}),
}));