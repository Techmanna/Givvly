"use client";

import * as React from "react";
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  ADMIN_PERMISSIONS,
  DEFAULT_CUSTOMER_REP_PERMISSIONS,
  READ_ONLY_ADMIN_PERMISSIONS,
  SUPER_ADMIN_WILDCARD,
  type AdminPermissionDefinition,
  type AdminPermissionGroup,
} from "@givvly/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/auth-store";
import {
  useAdminPermissionCatalog,
  useAdminRoles,
  useAdminUsers,
  useAssignUserAdminRole,
  useCreateAdminRole,
  useDeleteAdminRole,
  useUpdateAdminRole,
} from "../hooks/useAdmin";
import { useAdminPermissions } from "../permissions";
import type { AdminRoleRecord, AdminStaffUser } from "../types";

const GROUP_ORDER: AdminPermissionGroup[] = [
  "Overview",
  "Orders & Shipping",
  "Catalog & Vendors",
  "Events & Moderation",
  "Users",
  "Financial Ledger",
  "Governance",
];

export function RolesManagementView() {
  const { can } = useAdminPermissions();
  const canManage = can("roles:manage");
  const canReadUsers = can("users:read");
  const currentUser = useAuthStore((s) => s.user);

  const rolesQuery = useAdminRoles();
  const catalogQuery = useAdminPermissionCatalog();
  const usersQuery = useAdminUsers({ enabled: canManage && canReadUsers });

  const createRoleMutation = useCreateAdminRole();
  const updateRoleMutation = useUpdateAdminRole();
  const deleteRoleMutation = useDeleteAdminRole();
  const assignRoleMutation = useAssignUserAdminRole();

  const [roleDialogOpen, setRoleDialogOpen] = React.useState(false);
  const [editingRole, setEditingRole] = React.useState<AdminRoleRecord | null>(
    null
  );
  const [roleName, setRoleName] = React.useState("");
  const [roleDescription, setRoleDescription] = React.useState("");
  const [selectedPermissions, setSelectedPermissions] = React.useState<string[]>(
    []
  );

  const [deletingRole, setDeletingRole] =
    React.useState<AdminRoleRecord | null>(null);

  const [addStaffOpen, setAddStaffOpen] = React.useState(false);
  const [userSearch, setUserSearch] = React.useState("");
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [selectedRoleIdForNewStaff, setSelectedRoleIdForNewStaff] =
    React.useState("");

  const [revokingStaff, setRevokingStaff] =
    React.useState<AdminStaffUser | null>(null);

  const permissionsCatalog: readonly AdminPermissionDefinition[] =
    catalogQuery.data?.permissions ?? ADMIN_PERMISSIONS;

  const groupedPermissions = React.useMemo(() => {
    const map = new Map<AdminPermissionGroup, AdminPermissionDefinition[]>();
    for (const group of GROUP_ORDER) {
      map.set(group, []);
    }
    for (const perm of permissionsCatalog) {
      const bucket = map.get(perm.group) ?? [];
      bucket.push(perm);
      map.set(perm.group, bucket);
    }
    return GROUP_ORDER.map((group) => ({
      group,
      items: map.get(group) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [permissionsCatalog]);

  const roles = rolesQuery.data?.roles ?? [];
  const staffUsers = rolesQuery.data?.staffUsers ?? [];

  const nonAdminUsers = React.useMemo(() => {
    const all = usersQuery.data ?? [];
    const term = userSearch.trim().toLowerCase();
    return all
      .filter((u) => u.role !== "ADMIN")
      .filter((u) => {
        if (!term) return true;
        return (
          u.name.toLowerCase().includes(term) ||
          u.email.toLowerCase().includes(term)
        );
      })
      .slice(0, 20);
  }, [usersQuery.data, userSearch]);

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName("");
    setRoleDescription("");
    setSelectedPermissions([...DEFAULT_CUSTOMER_REP_PERMISSIONS]);
    setRoleDialogOpen(true);
  };

  const openEditRole = (role: AdminRoleRecord) => {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDescription(role.description ?? "");
    setSelectedPermissions(
      role.permissions.filter((p) => p !== SUPER_ADMIN_WILDCARD)
    );
    setRoleDialogOpen(true);
  };

  const openCloneRole = (role: AdminRoleRecord) => {
    setEditingRole(null);
    setRoleName(`${role.name} Copy`);
    setRoleDescription(role.description ?? "");
    setSelectedPermissions(
      role.permissions.includes(SUPER_ADMIN_WILDCARD)
        ? permissionsCatalog.map((p) => p.key)
        : [...role.permissions]
    );
    setRoleDialogOpen(true);
  };

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const toggleGroup = (items: AdminPermissionDefinition[]) => {
    const keys = items.map((i) => i.key);
    const allSelected = keys.every((k) => selectedPermissions.includes(k));
    setSelectedPermissions((prev) => {
      if (allSelected) {
        return prev.filter((k) => !keys.includes(k as any));
      }
      return Array.from(new Set([...prev, ...keys]));
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = roleName.trim();
    if (trimmedName.length < 2) {
      toast.error("Role name must be at least 2 characters.");
      return;
    }
    if (selectedPermissions.length === 0) {
      toast.error("Select at least one permission for this role.");
      return;
    }

    try {
      if (editingRole) {
        await updateRoleMutation.mutateAsync({
          id: editingRole.id,
          payload: {
            name: trimmedName,
            description: roleDescription.trim() || null,
            permissions: selectedPermissions,
          },
        });
        toast.success(`Role "${trimmedName}" updated`);
      } else {
        await createRoleMutation.mutateAsync({
          name: trimmedName,
          description: roleDescription.trim() || null,
          permissions: selectedPermissions,
        });
        toast.success(`Role "${trimmedName}" created`);
      }
      setRoleDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save role");
    }
  };

  const handleDeleteRole = async () => {
    if (!deletingRole) return;
    try {
      await deleteRoleMutation.mutateAsync(deletingRole.id);
      toast.success(`Role "${deletingRole.name}" deleted`);
      setDeletingRole(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete role");
    }
  };

  const handleReassignStaffRole = async (
    staff: AdminStaffUser,
    nextAdminRoleId: string
  ) => {
    if (!nextAdminRoleId) return;
    try {
      await assignRoleMutation.mutateAsync({
        userId: staff.id,
        role: "ADMIN",
        adminRoleId: nextAdminRoleId,
      });
      const roleObj = roles.find((r) => r.id === nextAdminRoleId);
      toast.success(
        `Updated ${staff.name} to ${roleObj?.name ?? "selected role"}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update staff role"
      );
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !selectedRoleIdForNewStaff) {
      toast.error("Select both a user account and an admin role.");
      return;
    }
    try {
      await assignRoleMutation.mutateAsync({
        userId: selectedUserId,
        role: "ADMIN",
        adminRoleId: selectedRoleIdForNewStaff,
      });
      toast.success("Staff role assigned successfully");
      setAddStaffOpen(false);
      setSelectedUserId("");
      setUserSearch("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not assign staff role"
      );
    }
  };

  const handleRevokeStaff = async () => {
    if (!revokingStaff) return;
    try {
      await assignRoleMutation.mutateAsync({
        userId: revokingStaff.id,
        role: "USER",
        adminRoleId: null,
      });
      toast.success(`Revoked admin access for ${revokingStaff.name}`);
      setRevokingStaff(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not revoke staff access"
      );
    }
  };

  if (rolesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Roles Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              Admin Roles ({roles.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Create custom permission sets for Customer Support, Operations,
              Finance, or Catalog teams. Changes take effect immediately on API
              and UI.
            </p>
          </div>
          {canManage && (
            <Button size="sm" onClick={openCreateRole} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Create Custom Role
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {roles.map((role) => {
            const isWildcard = role.permissions.includes(SUPER_ADMIN_WILDCARD);
            const writeCount = isWildcard
              ? permissionsCatalog.filter((p) => p.isWrite).length
              : permissionsCatalog.filter(
                  (p) => p.isWrite && role.permissions.includes(p.key)
                ).length;
            const readCount = isWildcard
              ? permissionsCatalog.filter((p) => !p.isWrite).length
              : permissionsCatalog.filter(
                  (p) => !p.isWrite && role.permissions.includes(p.key)
                ).length;

            return (
              <Card
                key={role.id}
                className={cn(
                  "border bg-card transition-all",
                  role.isSystem ? "border-primary/30" : "border-border/80"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-heading text-base font-bold">
                          {role.name}
                        </CardTitle>
                        {role.isSystem ? (
                          <Badge className="text-[10px]">System</Badge>
                        ) : writeCount === 0 ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Read-Only
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Custom
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {role.description || "Custom administrative role."}
                      </p>
                    </div>

                    {canManage && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title="Clone role"
                          onClick={() => openCloneRole(role)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {!role.isSystem && (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              title="Edit role permissions"
                              onClick={() => openEditRole(role)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              title="Delete role"
                              onClick={() => setDeletingRole(role)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {role.userCount} staff{" "}
                      {role.userCount === 1 ? "member" : "members"}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {isWildcard
                        ? "All permissions (Unrestricted)"
                        : `${readCount} read, ${writeCount} write`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {isWildcard ? (
                      <Badge
                        variant="outline"
                        className="border-primary/30 bg-primary/5 font-mono text-[10px] text-primary"
                      >
                        * (Full Access)
                      </Badge>
                    ) : (
                      <>
                        {role.permissions.slice(0, 8).map((perm) => (
                          <Badge
                            key={perm}
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            {perm}
                          </Badge>
                        ))}
                        {role.permissions.length > 8 && (
                          <Badge variant="secondary" className="text-[10px]">
                            +{role.permissions.length - 8} more
                          </Badge>
                        )}
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Staff Assignments Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Staff & Role Assignments ({staffUsers.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Assign registered accounts to an admin role or revoke staff access
              at any time.
            </p>
          </div>
          {canManage && canReadUsers && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const defaultRepRole =
                  roles.find((r) => r.slug === "customer-rep") ?? roles[0];
                setSelectedRoleIdForNewStaff(defaultRepRole?.id ?? "");
                setSelectedUserId("");
                setUserSearch("");
                setAddStaffOpen(true);
              }}
              className="gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Assign Staff Member
            </Button>
          )}
        </div>

        <div className="space-y-2.5">
          {staffUsers.map((staff) => {
            const isSelf = currentUser?.id === staff.id;
            const effectiveRoleId =
              staff.adminRoleId ??
              roles.find((r) => r.slug === "super-admin")?.id ??
              "";

            return (
              <Card key={staff.id} className="border border-border/80 bg-card">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-sm text-foreground truncate">
                        {staff.name}
                      </p>
                      {isSelf && (
                        <Badge variant="outline" className="text-[10px]">
                          You
                        </Badge>
                      )}
                      <Badge
                        variant={
                          staff.adminRole?.isSystem || !staff.adminRoleId
                            ? "default"
                            : "secondary"
                        }
                        className="text-[10px]"
                      >
                        {staff.adminRole?.name ?? "Super Admin (Legacy)"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {staff.email}
                    </p>
                  </div>

                  {canManage && !isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={effectiveRoleId}
                        disabled={assignRoleMutation.isPending}
                        onValueChange={(val) =>
                          void handleReassignStaffRole(staff, val)
                        }
                      >
                        <SelectTrigger
                          aria-label={`Role for ${staff.name}`}
                          className="h-8 w-[200px] text-xs bg-background"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map((r) => (
                            <SelectItem key={r.id} value={r.id} className="text-xs">
                              {r.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1"
                        disabled={assignRoleMutation.isPending}
                        onClick={() => setRevokingStaff(staff)}
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Create / Edit Role Modal */}
      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <form onSubmit={handleSaveRole} className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                {editingRole
                  ? `Edit Role: ${editingRole.name}`
                  : "Create Custom Admin Role"}
              </DialogTitle>
              <DialogDescription>
                Choose the exact dashboard pages and actions this role is
                permitted to perform.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Role Name *
                </label>
                <Input
                  placeholder="e.g. Customer Rep, Finance Reviewer, Ops Manager"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Description
                </label>
                <Input
                  placeholder="Short note about what this team member does"
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                />
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/40 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                Selected:{" "}
                <strong className="text-foreground">
                  {selectedPermissions.length}
                </strong>{" "}
                / {permissionsCatalog.length}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() =>
                    setSelectedPermissions([...DEFAULT_CUSTOMER_REP_PERMISSIONS])
                  }
                >
                  Customer Rep Preset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() =>
                    setSelectedPermissions([...READ_ONLY_ADMIN_PERMISSIONS])
                  }
                >
                  All Read-Only
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() =>
                    setSelectedPermissions(permissionsCatalog.map((p) => p.key))
                  }
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 text-[11px]"
                  onClick={() => setSelectedPermissions([])}
                >
                  Clear
                </Button>
              </div>
            </div>

            {/* Permission Matrix */}
            <div className="space-y-4">
              {groupedPermissions.map(({ group, items }) => {
                const allSelected = items.every((i) =>
                  selectedPermissions.includes(i.key)
                );
                return (
                  <div
                    key={group}
                    className="rounded-xl border border-border/80 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                        {group}
                      </h4>
                      <button
                        type="button"
                        onClick={() => toggleGroup(items)}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        {allSelected ? "Unselect group" : "Select group"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {items.map((perm) => {
                        const checked = selectedPermissions.includes(perm.key);
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            onClick={() => togglePermission(perm.key)}
                            className={cn(
                              "flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-all",
                              checked
                                ? "border-primary/50 bg-primary/5"
                                : "border-border/60 bg-background hover:bg-muted/40"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                                checked
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-muted-foreground/40"
                              )}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-foreground">
                                  {perm.label}
                                </span>
                                {perm.isSensitive ? (
                                  <Badge
                                    variant="destructive"
                                    className="px-1 py-0 text-[9px]"
                                  >
                                    Sensitive
                                  </Badge>
                                ) : perm.isWrite ? (
                                  <Badge
                                    variant="secondary"
                                    className="px-1 py-0 text-[9px]"
                                  >
                                    Write
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="px-1 py-0 text-[9px]"
                                  >
                                    Read
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground leading-snug">
                                {perm.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRoleDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  createRoleMutation.isPending || updateRoleMutation.isPending
                }
              >
                {editingRole ? "Save Changes" : "Create Role"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Staff Modal */}
      <Dialog open={addStaffOpen} onOpenChange={setAddStaffOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleAddStaff} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-primary" />
                Assign Staff Member
              </DialogTitle>
              <DialogDescription>
                Grant a registered Givvly user scoped admin console access using
                one of your configured roles.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">
                1. Find User Account
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search by name or email..."
                  className="pl-8 text-xs"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>

              <div className="max-h-48 overflow-y-auto rounded-lg border border-border/80 divide-y divide-border/60">
                {usersQuery.isLoading ? (
                  <p className="p-3 text-xs text-muted-foreground">
                    Loading users...
                  </p>
                ) : nonAdminUsers.length === 0 ? (
                  <p className="p-3 text-xs text-muted-foreground">
                    No matching non-admin users found.
                  </p>
                ) : (
                  nonAdminUsers.map((u) => {
                    const active = selectedUserId === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUserId(u.id)}
                        className={cn(
                          "flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors",
                          active
                            ? "bg-primary/10 text-primary font-semibold"
                            : "hover:bg-muted/50"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{u.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {u.email}
                          </p>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                2. Select Admin Role
              </label>
              <Select
                value={selectedRoleIdForNewStaff}
                onValueChange={setSelectedRoleIdForNewStaff}
              >
                <SelectTrigger className="h-9 text-xs bg-background">
                  <SelectValue placeholder="Select an admin role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id} className="text-xs">
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddStaffOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!selectedUserId || assignRoleMutation.isPending}
              >
                Grant Role Access
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Role Confirm Dialog */}
      <Dialog
        open={Boolean(deletingRole)}
        onOpenChange={(open) => {
          if (!open) setDeletingRole(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-4 w-4" />
              Delete Role &quot;{deletingRole?.name}&quot;?
            </DialogTitle>
            <DialogDescription>
              This custom role will be permanently removed. Roles with currently
              assigned staff cannot be deleted until staff are reassigned.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRole(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteRoleMutation.isPending}
              onClick={() => void handleDeleteRole()}
            >
              Delete Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Staff Access Confirm Dialog */}
      <Dialog
        open={Boolean(revokingStaff)}
        onOpenChange={(open) => {
          if (!open) setRevokingStaff(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Lock className="h-4 w-4" />
              Revoke Admin Access?
            </DialogTitle>
            <DialogDescription>
              {revokingStaff?.name} ({revokingStaff?.email}) will immediately
              lose all Admin Console access and return to a standard user
              account.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokingStaff(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={assignRoleMutation.isPending}
              onClick={() => void handleRevokeStaff()}
            >
              Confirm Revoke
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
