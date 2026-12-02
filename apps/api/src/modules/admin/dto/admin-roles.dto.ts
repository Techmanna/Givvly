import { z } from "zod";
import { isValidAdminPermission } from "../../../common/permissions/admin-permissions";

const permissionKeySchema = z
  .string()
  .trim()
  .min(1)
  .refine((val) => isValidAdminPermission(val) && val !== "*", {
    message: "Invalid or restricted admin permission key",
  });

export const createAdminRoleSchema = z.object({
  name: z.string().trim().min(2, "Role name must be at least 2 characters").max(80),
  description: z.string().trim().max(300).optional().nullable(),
  permissions: z
    .array(permissionKeySchema)
    .min(1, "Select at least one permission")
    .transform((arr) => Array.from(new Set(arr))),
});

export const updateAdminRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  permissions: z
    .array(permissionKeySchema)
    .min(1, "Select at least one permission")
    .transform((arr) => Array.from(new Set(arr)))
    .optional(),
});

export const assignUserAdminRoleSchema = z.object({
  role: z.enum(["USER", "ADMIN"]),
  adminRoleId: z.string().uuid().nullable().optional(),
});

export type CreateAdminRoleDto = z.infer<typeof createAdminRoleSchema>;
export type UpdateAdminRoleDto = z.infer<typeof updateAdminRoleSchema>;
export type AssignUserAdminRoleDto = z.infer<typeof assignUserAdminRoleSchema>;
