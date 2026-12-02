import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DEFAULT_CUSTOMER_REP_PERMISSIONS } from "@givvly/contracts";
import { AdminShell } from "./components/AdminShell";
import { RequirePermission, AdminPermissionProvider } from "./permissions";

let mockPathname = "/admin";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

function renderWithQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("Dynamic Admin RBAC UI", () => {
  beforeEach(() => {
    mockPathname = "/admin";
  });

  it("filters AdminShell navigation items for Customer Rep (Read-Only)", () => {
    renderWithQuery(
      <AdminShell
        userName="Chidi Support"
        userEmail="chidi@givvly.store"
        userPermissions={[...DEFAULT_CUSTOMER_REP_PERMISSIONS]}
        adminRoleName="Customer Rep (Read-Only)"
      >
        <div>Allowed Content</div>
      </AdminShell>
    );

    expect(screen.getByText("Allowed Content")).toBeInTheDocument();
    expect(screen.getByText("Customer Rep (Read-Only)")).toBeInTheDocument();
    expect(screen.getByText("Orders & Shipping")).toBeInTheDocument();
    expect(screen.getByText("User Accounts")).toBeInTheDocument();

    // Restricted items must NOT appear in sidebar
    expect(screen.queryByText("Dual-Entry Ledger")).not.toBeInTheDocument();
    expect(screen.queryByText("Bank Payouts")).not.toBeInTheDocument();
    expect(screen.queryByText("Platform Settings")).not.toBeInTheDocument();
    expect(screen.queryByText("Roles & Staff")).not.toBeInTheDocument();
  });

  it("blocks direct navigation to restricted routes with Access Restricted card", () => {
    mockPathname = "/admin/ledger";

    renderWithQuery(
      <AdminShell
        userName="Chidi Support"
        userEmail="chidi@givvly.store"
        userPermissions={[...DEFAULT_CUSTOMER_REP_PERMISSIONS]}
        adminRoleName="Customer Rep (Read-Only)"
      >
        <div>Secret Ledger Table</div>
      </AdminShell>
    );

    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(screen.queryByText("Secret Ledger Table")).not.toBeInTheDocument();
  });

  it("gates write controls via RequirePermission", () => {
    render(
      <AdminPermissionProvider
        permissions={["orders:read"]}
        adminRoleName="Customer Rep (Read-Only)"
      >
        <RequirePermission permission="orders:read">
          <div>View Order Details</div>
        </RequirePermission>
        <RequirePermission permission="orders:refund">
          <button>Issue Refund</button>
        </RequirePermission>
      </AdminPermissionProvider>
    );

    expect(screen.getByText("View Order Details")).toBeInTheDocument();
    expect(screen.queryByText("Issue Refund")).not.toBeInTheDocument();
  });
});
