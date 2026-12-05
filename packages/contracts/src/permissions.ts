export type AdminPermissionGroup =
  | "Overview"
  | "Orders & Shipping"
  | "Catalog & Vendors"
  | "Events & Moderation"
  | "Users"
  | "Financial Ledger"
  | "Governance";

export interface AdminPermissionDefinition {
  key: AdminPermission;
  group: AdminPermissionGroup;
  label: string;
  description: string;
  isWrite: boolean;
  isSensitive?: boolean;
}

export const ADMIN_PERMISSION_KEYS = [
  "overview:read",
  "orders:read",
  "orders:create",
  "orders:update_status",
  "orders:quote",
  "orders:forward_vendor",
  "orders:refund",
  "shipping:read",
  "shipping:write",
  "products:read",
  "products:write",
  "discounts:read",
  "discounts:write",
  "vendors:read",
  "vendors:write",
  "vendors:recalculate_prices",
  "events:read",
  "events:write",
  "moderation:read",
  "moderation:write",
  "disputes:read",
  "disputes:write",
  "users:read",
  "users:manage_status",
  "payments:read",
  "payments:verify_manual",
  "payouts:read",
  "payouts:approve",
  "ledger:read",
  "pnl:read",
  "audit:read",
  "settings:read",
  "settings:write",
  "roles:read",
  "roles:manage",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSION_KEYS)[number];
export type AdminPermissionOrWildcard = AdminPermission | "*";

export const SUPER_ADMIN_WILDCARD = "*" as const;

export const ADMIN_PERMISSIONS: readonly AdminPermissionDefinition[] = [
  {
    key: "overview:read",
    group: "Overview",
    label: "View Executive Overview",
    description: "Access the main admin overview dashboard and summary KPIs.",
    isWrite: false,
  },
  {
    key: "orders:read",
    group: "Orders & Shipping",
    label: "View Orders & Quotes",
    description: "Inspect orders, delivery tracking, quotes, and fulfillment details.",
    isWrite: false,
  },
  {
    key: "orders:create",
    group: "Orders & Shipping",
    label: "Create Orders for Customers",
    description: "Create orders on behalf of customers and generate shareable payment links.",
    isWrite: true,
  },
  {
    key: "orders:update_status",
    group: "Orders & Shipping",
    label: "Update Order Status",
    description: "Transition order fulfillment statuses (Confirmed, Packed, Shipped, Delivered).",
    isWrite: true,
  },
  {
    key: "orders:quote",
    group: "Orders & Shipping",
    label: "Provide Custom Quotes",
    description: "Submit pricing quotes for bespoke gift orders.",
    isWrite: true,
  },
  {
    key: "orders:forward_vendor",
    group: "Orders & Shipping",
    label: "Forward Orders to Vendors",
    description: "Dispatch order fulfillment notifications to vendors.",
    isWrite: true,
  },
  {
    key: "orders:refund",
    group: "Orders & Shipping",
    label: "Initiate Refunds",
    description: "Trigger wallet or payment-gateway refunds on paid orders.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "shipping:read",
    group: "Orders & Shipping",
    label: "View Shipping Zones",
    description: "View configured delivery zones and shipping rates.",
    isWrite: false,
  },
  {
    key: "shipping:write",
    group: "Orders & Shipping",
    label: "Manage Shipping Zones",
    description: "Create, update, or delete shipping zones and fees.",
    isWrite: true,
  },
  {
    key: "products:read",
    group: "Catalog & Vendors",
    label: "View Gifts & Collections",
    description: "Browse products, gift combos, and curated collections.",
    isWrite: false,
  },
  {
    key: "products:write",
    group: "Catalog & Vendors",
    label: "Manage Gifts & Collections",
    description: "Create, edit, delete, or bulk-update products, collections, and digital gift catalog.",
    isWrite: true,
  },
  {
    key: "discounts:read",
    group: "Catalog & Vendors",
    label: "View Discounts & Promos",
    description: "View configured order-level and product-level discount rules.",
    isWrite: false,
  },
  {
    key: "discounts:write",
    group: "Catalog & Vendors",
    label: "Manage Discounts & Promos",
    description: "Create, enable/disable, edit, or delete discount rules and promo thresholds.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "vendors:read",
    group: "Catalog & Vendors",
    label: "View Vendors",
    description: "Inspect vendor profiles, markup rules, and fulfillment contacts.",
    isWrite: false,
  },
  {
    key: "vendors:write",
    group: "Catalog & Vendors",
    label: "Manage Vendors",
    description: "Create, update, or delete vendor accounts and settings.",
    isWrite: true,
  },
  {
    key: "vendors:recalculate_prices",
    group: "Catalog & Vendors",
    label: "Recalculate Vendor Prices",
    description: "Batch-recalculate retail prices across a vendor's products.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "events:read",
    group: "Events & Moderation",
    label: "View Celebrations",
    description: "Inspect host celebrations, registries, and event metrics.",
    isWrite: false,
  },
  {
    key: "events:write",
    group: "Events & Moderation",
    label: "Moderate Celebrations",
    description: "Change event publication status or delete celebrations.",
    isWrite: true,
  },
  {
    key: "moderation:read",
    group: "Events & Moderation",
    label: "View Moderation Queue",
    description: "Inspect flagged posts, guestbook notes, and reported items.",
    isWrite: false,
  },
  {
    key: "moderation:write",
    group: "Events & Moderation",
    label: "Act on Moderation Queue",
    description: "Approve, hide, or remove moderated content.",
    isWrite: true,
  },
  {
    key: "disputes:read",
    group: "Events & Moderation",
    label: "View Disputes & Claims",
    description: "Inspect customer disputes and claim details.",
    isWrite: false,
  },
  {
    key: "disputes:write",
    group: "Events & Moderation",
    label: "Resolve Disputes",
    description: "Update dispute statuses and record resolutions.",
    isWrite: true,
  },
  {
    key: "users:read",
    group: "Users",
    label: "View User Accounts",
    description: "Search and inspect registered user accounts and profiles.",
    isWrite: false,
  },
  {
    key: "users:manage_status",
    group: "Users",
    label: "Suspend & Restore Users",
    description: "Suspend or reactivate user accounts.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "payments:read",
    group: "Financial Ledger",
    label: "View Payment Inflows",
    description: "Inspect gateway payment records, references, and statuses.",
    isWrite: false,
  },
  {
    key: "payments:verify_manual",
    group: "Financial Ledger",
    label: "Verify Manual Bank Transfers",
    description: "Verify and confirm manual bank transfer payments before marking orders paid.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "payouts:read",
    group: "Financial Ledger",
    label: "View Bank Payouts",
    description: "Inspect host bank payout requests and disbursement statuses.",
    isWrite: false,
  },
  {
    key: "payouts:approve",
    group: "Financial Ledger",
    label: "Approve & Process Payouts",
    description: "Approve, execute, or reject bank payouts.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "ledger:read",
    group: "Financial Ledger",
    label: "View Dual-Entry Ledger",
    description: "Inspect accounting ledger entries and wallet movements.",
    isWrite: false,
  },
  {
    key: "pnl:read",
    group: "Financial Ledger",
    label: "View P&L & Margins",
    description: "Access revenue, cost, and profit margin analytics.",
    isWrite: false,
  },
  {
    key: "audit:read",
    group: "Governance",
    label: "View Audit Logs",
    description: "Inspect administrative action logs and security trail.",
    isWrite: false,
  },
  {
    key: "settings:read",
    group: "Governance",
    label: "View Platform Settings",
    description: "Inspect payment gateway, fee, and platform configurations.",
    isWrite: false,
  },
  {
    key: "settings:write",
    group: "Governance",
    label: "Modify Platform Settings",
    description: "Change platform fees, payment providers, and global settings.",
    isWrite: true,
    isSensitive: true,
  },
  {
    key: "roles:read",
    group: "Governance",
    label: "View Roles & Staff",
    description: "View configured admin roles and staff role assignments.",
    isWrite: false,
  },
  {
    key: "roles:manage",
    group: "Governance",
    label: "Manage Roles & Staff",
    description: "Create, edit, or delete admin roles and assign roles to staff accounts.",
    isWrite: true,
    isSensitive: true,
  },
];

export const ADMIN_PERMISSION_KEY_SET: ReadonlySet<string> = new Set(
  ADMIN_PERMISSION_KEYS
);

export const READ_ONLY_ADMIN_PERMISSIONS: readonly AdminPermission[] =
  ADMIN_PERMISSIONS.filter((p) => !p.isWrite).map((p) => p.key);

export const DEFAULT_CUSTOMER_REP_PERMISSIONS: readonly AdminPermission[] = [
  "overview:read",
  "orders:read",
  "users:read",
  "events:read",
  "disputes:read",
  "payments:read",
];

export function isValidAdminPermission(value: string): value is AdminPermissionOrWildcard {
  return value === SUPER_ADMIN_WILDCARD || ADMIN_PERMISSION_KEY_SET.has(value);
}

/**
 * Checks whether a permission set satisfies one or more required permissions.
 * Super Admins with "*" pass every permission check.
 */
export function hasAdminPermission(
  userPermissions: readonly string[] | null | undefined,
  required: AdminPermission | readonly AdminPermission[],
  mode: "all" | "any" = "all"
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false;
  if (userPermissions.includes(SUPER_ADMIN_WILDCARD)) return true;

  const requiredList = Array.isArray(required) ? required : [required];
  if (requiredList.length === 0) return true;

  if (mode === "any") {
    return requiredList.some((perm) => userPermissions.includes(perm));
  }
  return requiredList.every((perm) => userPermissions.includes(perm));
}

export type AdminRoleSummary = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isSystem: boolean;
  permissions: string[];
};
