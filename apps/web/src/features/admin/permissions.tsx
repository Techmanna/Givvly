"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import {
  hasAdminPermission,
  SUPER_ADMIN_WILDCARD,
  type AdminPermission,
} from "@givvly/contracts";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type AdminPermissionContextValue = {
  permissions: string[];
  adminRoleName: string;
  isSuperAdmin: boolean;
};

const AdminPermissionContext =
  React.createContext<AdminPermissionContextValue | null>(null);

export function AdminPermissionProvider({
  permissions,
  adminRoleName,
  children,
}: {
  permissions?: string[];
  adminRoleName?: string;
  children: React.ReactNode;
}) {
  const storeUser = useAuthStore((s) => s.user);

  const value = React.useMemo<AdminPermissionContextValue>(() => {
    const resolvedPermissions =
      permissions !== undefined
        ? permissions
        : storeUser?.permissions !== undefined
          ? storeUser.permissions
          : storeUser?.role === "ADMIN"
            ? [SUPER_ADMIN_WILDCARD]
            : [SUPER_ADMIN_WILDCARD];

    const isSuperAdmin = resolvedPermissions.includes(SUPER_ADMIN_WILDCARD);
    const resolvedRoleName =
      adminRoleName ||
      storeUser?.adminRole?.name ||
      (isSuperAdmin ? "Super Admin" : "Staff");

    return {
      permissions: resolvedPermissions,
      adminRoleName: resolvedRoleName,
      isSuperAdmin,
    };
  }, [permissions, adminRoleName, storeUser]);

  return (
    <AdminPermissionContext.Provider value={value}>
      {children}
    </AdminPermissionContext.Provider>
  );
}

export function useAdminPermissions() {
  const ctx = React.useContext(AdminPermissionContext);
  const storeUser = useAuthStore((s) => s.user);

  const permissions = React.useMemo(() => {
    if (ctx) return ctx.permissions;
    if (storeUser?.permissions !== undefined) return storeUser.permissions;
    if (storeUser?.role === "ADMIN") return [SUPER_ADMIN_WILDCARD];
    return [SUPER_ADMIN_WILDCARD];
  }, [ctx, storeUser]);

  const isSuperAdmin = permissions.includes(SUPER_ADMIN_WILDCARD);
  const adminRoleName =
    ctx?.adminRoleName ||
    storeUser?.adminRole?.name ||
    (isSuperAdmin ? "Super Admin" : "Staff");

  const can = React.useCallback(
    (
      required: AdminPermission | readonly AdminPermission[],
      mode: "all" | "any" = "all"
    ) => hasAdminPermission(permissions, required, mode),
    [permissions]
  );

  return {
    permissions,
    adminRoleName,
    isSuperAdmin,
    can,
  };
}

export function RequirePermission({
  permission,
  mode = "all",
  fallback = null,
  children,
}: {
  permission: AdminPermission | readonly AdminPermission[];
  mode?: "all" | "any";
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { can } = useAdminPermissions();
  if (!can(permission, mode)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}

export function AdminAccessDeniedCard({
  requiredPermission,
  fallbackHref = "/admin",
}: {
  requiredPermission?: string;
  fallbackHref?: string;
}) {
  return (
    <Card className="mx-auto max-w-lg border-destructive/20 bg-card shadow-sm">
      <CardContent className="flex flex-col items-center p-8 text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-heading text-lg font-bold text-foreground">
            Access Restricted
          </h2>
          <p className="text-sm text-muted-foreground">
            Your assigned admin role does not include permission to view this
            section. Contact a Super Admin if you need access.
          </p>
          {requiredPermission && (
            <p className="pt-1 font-mono text-[11px] text-muted-foreground">
              Required permission: {requiredPermission}
            </p>
          )}
        </div>
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href={fallbackHref}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Allowed Section</span>
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
