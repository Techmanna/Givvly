"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logoutUser } from "@/features/auth/api";
import { useAuthStore } from "@/stores/auth-store";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  CreditCard,
  Building2,
  BookOpen,
  Shield,
  ShieldCheck,
  AlertCircle,
  Users,
  Store,
  ArrowUpRight,
  Menu,
  X,
  ExternalLink,
  ChevronRight,
  LogOut,
  Share,
  Settings,
  Truck,
  TrendingUp,
  KeyRound,
  Percent,
} from "lucide-react";
import { hasAdminPermission, type AdminPermission } from "@givvly/contracts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { BrandLogo } from "@/components/shared/BrandLogo";
import {
  AdminAccessDeniedCard,
  AdminPermissionProvider,
  useAdminPermissions,
} from "../permissions";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission: AdminPermission;
  badge?: string;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: "OPERATIONS",
    items: [
      {
        href: "/admin",
        label: "Executive Overview",
        icon: LayoutDashboard,
        requiredPermission: "overview:read",
      },
      {
        href: "/admin/orders",
        label: "Orders & Shipping",
        icon: ShoppingBag,
        requiredPermission: "orders:read",
        badge: "Live",
      },
      {
        href: "/admin/shipping",
        label: "Shipping Zones",
        icon: Truck,
        requiredPermission: "shipping:read",
      },
      {
        href: "/admin/products",
        label: "Gifts & Combos",
        icon: Package,
        requiredPermission: "products:read",
      },
      {
        href: "/admin/discounts",
        label: "Discounts & Promos",
        icon: Percent,
        requiredPermission: "discounts:read",
      },
      {
        href: "/admin/events",
        label: "Celebrations",
        icon: Share,
        requiredPermission: "events:read",
      },
    ],
  },
  {
    title: "FINANCIAL LEDGER",
    items: [
      {
        href: "/admin/payments",
        label: "Payment Inflow",
        icon: CreditCard,
        requiredPermission: "payments:read",
      },
      {
        href: "/admin/payouts",
        label: "Bank Payouts",
        icon: Building2,
        requiredPermission: "payouts:read",
      },
      {
        href: "/admin/ledger",
        label: "Dual-Entry Ledger",
        icon: BookOpen,
        requiredPermission: "ledger:read",
      },
      {
        href: "/admin/pnl",
        label: "P&L & Margins",
        icon: TrendingUp,
        requiredPermission: "pnl:read",
      },
    ],
  },
  {
    title: "GOVERNANCE",
    items: [
      {
        href: "/admin/users",
        label: "User Accounts",
        icon: Users,
        requiredPermission: "users:read",
      },
      {
        href: "/admin/roles",
        label: "Roles & Staff",
        icon: KeyRound,
        requiredPermission: "roles:read",
      },
      {
        href: "/admin/audit-logs",
        label: "Audit Logs",
        icon: ShieldCheck,
        requiredPermission: "audit:read",
      },
      {
        href: "/admin/moderation",
        label: "Moderation Queue",
        icon: Shield,
        requiredPermission: "moderation:read",
      },
      {
        href: "/admin/disputes",
        label: "Disputes & Claims",
        icon: AlertCircle,
        requiredPermission: "disputes:read",
      },
      {
        href: "/admin/vendors",
        label: "Vendors",
        icon: Store,
        requiredPermission: "vendors:read",
      },
      {
        href: "/admin/settings",
        label: "Platform Settings",
        icon: Settings,
        requiredPermission: "settings:read",
      },
    ],
  },
];

function getRequiredPermissionForPath(pathname: string): AdminPermission | null {
  if (pathname === "/admin") {
    return "overview:read";
  }
  const allItems = NAV_GROUPS.flatMap((g) => g.items).filter(
    (item) => item.href !== "/admin"
  );
  // Match longest prefix first
  allItems.sort((a, b) => b.href.length - a.href.length);
  const match = allItems.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.requiredPermission ?? null;
}

export function AdminShell({
  children,
  userName = "Administrator",
  userEmail = "",
  userPermissions,
  adminRoleName,
}: {
  children: React.ReactNode;
  userName?: string;
  userEmail?: string;
  userPermissions?: string[];
  adminRoleName?: string;
}) {
  return (
    <AdminPermissionProvider
      permissions={userPermissions}
      adminRoleName={adminRoleName}
    >
      <AdminShellInner userName={userName} userEmail={userEmail}>
        {children}
      </AdminShellInner>
    </AdminPermissionProvider>
  );
}

function AdminShellInner({
  children,
  userName,
  userEmail,
}: {
  children: React.ReactNode;
  userName: string;
  userEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clear);
  const { permissions, adminRoleName } = useAdminPermissions();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNavGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      hasAdminPermission(permissions, item.requiredPermission)
    ),
  })).filter((group) => group.items.length > 0);

  const firstAllowedHref = visibleNavGroups[0]?.items[0]?.href ?? "/dashboard";
  const requiredPathPermission = getRequiredPermissionForPath(pathname);
  const isRouteAllowed =
    !requiredPathPermission ||
    hasAdminPermission(permissions, requiredPathPermission);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutUser();
    } catch {
      // ignore
    } finally {
      clearAuth();
      if (typeof window !== "undefined") {
        try {
          window.location.href = "/login";
        } catch {
          router.push("/login");
          router.refresh();
        }
      } else {
        router.push("/login");
        router.refresh();
      }
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Fixed Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-screen w-64 flex-col justify-between border-r border-border bg-card/95 backdrop-blur-md lg:flex">
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Logo & Brand Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/80 px-6">
            <div className="flex items-center gap-2.5">
              <BrandLogo href="/admin" />
              <Badge
                variant="outline"
                className="border-primary/30 bg-primary/10 text-[10px] font-semibold text-primary uppercase"
              >
                Admin
              </Badge>
            </div>
          </div>

          {/* Navigation Groups (independent internal scroll) */}
          <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-6">
            {visibleNavGroups.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "group flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                            : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0 transition-colors",
                              isActive
                                ? "text-primary-foreground"
                                : "text-muted-foreground group-hover:text-foreground"
                            )}
                          />
                          <span>{item.label}</span>
                        </span>

                        {item.badge && (
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase",
                              isActive
                                ? "bg-primary-foreground/20 text-primary-foreground"
                                : "bg-primary/10 text-primary"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Sidebar Footer: User & Quick Switch */}
        <div className="shrink-0 border-t border-border/80 bg-card/40 p-4 space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-muted/40 p-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground">
                {userName}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                {userEmail}
              </p>
            </div>
            <Badge variant="outline" className="max-w-[92px] truncate text-[9px] uppercase">
              {adminRoleName}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="flex-1 justify-center text-xs"
            >
              <Link href="/dashboard">
                <span>Host View</span>
                <ArrowUpRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive px-2.5"
              title="Sign out of Admin Console"
            >
              <LogOut className="h-3.5 w-3.5 mr-1" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileOpen(false)}
          />

          <div className="relative flex w-full max-w-xs flex-1 flex-col justify-between border-r border-border bg-card p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-border/80 pb-4">
                <span className="font-heading text-lg font-bold text-primary">
                  Givvly Admin
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <nav className="mt-4 space-y-6 overflow-y-auto">
                {visibleNavGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {group.title}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.href === "/admin"
                            ? pathname === "/admin"
                            : pathname.startsWith(item.href);

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium",
                              isActive
                                ? "bg-primary text-primary-foreground font-semibold"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                          >
                            <Icon className="h-4 w-4" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>

            <div className="border-t border-border pt-3 space-y-2">
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/dashboard">
                  <span>Exit to Host Portal</span>
                  <ArrowUpRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full justify-center text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (offset by fixed sidebar on lg screens) */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Fixed / Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <span>Operations Hub</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-medium text-foreground capitalize">
                {pathname.replace("/admin", "").replace("/", "") || "Overview"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-600 font-medium hidden sm:inline-flex"
            >
              <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Operations
            </Badge>

            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href="/dashboard">
                <span>Host View</span>
                <ExternalLink className="ml-1.5 h-3 w-3" />
              </Link>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive border-border h-8 gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        {/* Main Body */}
        <main className="flex-1 px-4 py-8 sm:px-8 max-w-7xl w-full mx-auto">
          {isRouteAllowed ? (
            children
          ) : (
            <AdminAccessDeniedCard
              requiredPermission={requiredPathPermission ?? undefined}
              fallbackHref={firstAllowedHref}
            />
          )}
        </main>
      </div>
    </div>
  );
}

