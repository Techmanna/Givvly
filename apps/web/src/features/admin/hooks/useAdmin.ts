import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bulkDeleteAdminProducts,
  bulkUpdateAdminProductStock,
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminDisputes,
  fetchAdminEvents,
  fetchAdminEventDetail,
  updateAdminEventStatus,
  deleteAdminEvent,
  fetchAdminLedger,
  fetchAdminLedgerReport,
  fetchAdminFinancePnl,
  fetchAdminModerationQueue,
  fetchAdminOrderDetail,
  fetchAdminOrders,
  fetchAdminPayments,
  fetchAdminPayouts,
  fetchAdminProducts,
  fetchAdminUsers,
  fetchAdminUserDetail,
  suspendAdminUser,
  restoreAdminUser,
  fetchAdminVendors,
  resolveAdminDispute,
  resolveAdminModerationItem,
  retryAdminPayout,
  updateAdminOrderStatus,
  createAdminOrder,
  verifyManualOrderPayment,
  type CreateAdminOrderPayload,
  updateAdminProduct,
  fetchAdminBespokeQuotes,
  provideAdminBespokeQuote,
  fetchAdminShippingZones,
  createAdminShippingZone,
  updateAdminShippingZone,
  deleteAdminShippingZone,
  createAdminVendor,
  updateAdminVendor,
  deleteAdminVendor,
  recalculateVendorPrices,
  forwardOrderToVendor,
  issueAdminRefund,
  fetchAdminPermissionCatalog,
  fetchAdminRoles,
  createAdminRole,
  updateAdminRole,
  deleteAdminRole,
  assignUserAdminRole,
  fetchAdminDiscounts,
  createAdminDiscount,
  updateAdminDiscount,
  deleteAdminDiscount,
} from "../api";
import { adminKeys } from "../keys";

export function useAdminModerationQueue(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.moderation(),
    queryFn: () => fetchAdminModerationQueue(),
    enabled: options?.enabled ?? true,
  });
}

export function useResolveModerationItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      itemId,
      status,
    }: {
      itemId: string;
      status: "APPROVED" | "REMOVED";
    }) => resolveAdminModerationItem(itemId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.moderation() });
    },
  });
}

export function useAdminPayouts(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.payouts(),
    queryFn: () => fetchAdminPayouts(),
    enabled: options?.enabled ?? true,
  });
}

export function useRetryAdminPayout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payoutId: string) => retryAdminPayout(payoutId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.payouts() });
    },
  });
}

export function useAdminLedger() {
  return useQuery({
    queryKey: adminKeys.ledger(),
    queryFn: () => fetchAdminLedger(),
  });
}

export function useAdminFinancePnl(params?: {
  days?: number;
  startDate?: string;
  endDate?: string;
}) {
  return useQuery({
    queryKey: adminKeys.financePnl(params),
    queryFn: () => fetchAdminFinancePnl(params),
  });
}

export function useAdminLedgerReport() {
  return useQuery({
    queryKey: [...adminKeys.ledger(), "report"] as const,
    queryFn: () => fetchAdminLedgerReport(),
  });
}

export function useAdminDisputes(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.disputes(),
    queryFn: () => fetchAdminDisputes(),
    enabled: options?.enabled ?? true,
  });
}

export function useResolveAdminDispute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      disputeId,
      status,
    }: {
      disputeId: string;
      status: "RESOLVED" | "REJECTED";
    }) => resolveAdminDispute(disputeId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.disputes() });
    },
  });
}

export function useAdminEvents(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.events(),
    queryFn: () => fetchAdminEvents(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminEventDetail(id: string | null) {
  return useQuery({
    queryKey: id ? adminKeys.eventDetail(id) : ["admin", "events", "none"],
    queryFn: () => fetchAdminEventDetail(id!),
    enabled: Boolean(id),
  });
}

export function useUpdateAdminEventStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
      reason?: string;
    }) => updateAdminEventStatus(id, status, reason),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.events() });
      queryClient.invalidateQueries({ queryKey: adminKeys.eventDetail(variables.id) });
    },
  });
}

export function useDeleteAdminEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAdminEvent(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.events() });
    },
  });
}

export function useAdminPayments(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.payments(),
    queryFn: () => fetchAdminPayments(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminOrders(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.orders(),
    queryFn: () => fetchAdminOrders(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminOrderDetail(orderId: string) {
  return useQuery({
    queryKey: adminKeys.orderDetail(orderId),
    queryFn: () => fetchAdminOrderDetail(orderId),
    enabled: Boolean(orderId),
  });
}

export function useAdminVendors(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.vendors(),
    queryFn: () => fetchAdminVendors(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminUsers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.users(),
    queryFn: () => fetchAdminUsers(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminUserDetail(id: string | null) {
  return useQuery({
    queryKey: id ? adminKeys.userDetail(id) : ["admin", "users", "none"],
    queryFn: () => fetchAdminUserDetail(id!),
    enabled: Boolean(id),
  });
}

export function useSuspendAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => suspendAdminUser(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      queryClient.invalidateQueries({ queryKey: adminKeys.userDetail(id) });
    },
  });
}

export function useRestoreAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => restoreAdminUser(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      queryClient.invalidateQueries({ queryKey: adminKeys.userDetail(id) });
    },
  });
}

export function useAdminProducts(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.products(),
    queryFn: () => fetchAdminProducts(),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateAdminProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAdminProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useUpdateAdminProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      patch,
    }: {
      productId: string;
      patch: Parameters<typeof updateAdminProduct>[1];
    }) => updateAdminProduct(productId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useDeleteAdminProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => deleteAdminProduct(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useBulkDeleteAdminProducts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ids, permanent }: { ids: string[]; permanent?: boolean }) =>
      bulkDeleteAdminProducts(ids, permanent),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
      queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
  });
}

export function useBulkUpdateAdminProductStock() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ids, inStock }: { ids: string[]; inStock: boolean }) =>
      bulkUpdateAdminProductStock(ids, inStock),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
      queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
  });
}

export function useUpdateAdminOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      status,
    }: {
      orderId: string;
      status: Parameters<typeof updateAdminOrderStatus>[1];
    }) => updateAdminOrderStatus(orderId, status),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
      if (variables?.orderId) {
        queryClient.invalidateQueries({
          queryKey: adminKeys.orderDetail(variables.orderId),
        });
      }
    },
  });
}

export function useCreateAdminOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAdminOrderPayload) => createAdminOrder(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
    },
  });
}

export function useVerifyManualOrderPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: { bankReference: string; senderName?: string; note?: string };
    }) => verifyManualOrderPayment(orderId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
      queryClient.invalidateQueries({ queryKey: adminKeys.payments() });
      if (variables?.orderId) {
        queryClient.invalidateQueries({
          queryKey: adminKeys.orderDetail(variables.orderId),
        });
      }
    },
  });
}

export function useAdminBespokeQuotes() {
  return useQuery({
    queryKey: adminKeys.quotes(),
    queryFn: () => fetchAdminBespokeQuotes(),
  });
}

export function useProvideAdminBespokeQuote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: import("@givvly/contracts").ProvideBespokeQuoteInput;
    }) => provideAdminBespokeQuote(orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.quotes() });
      queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
    },
  });
}

export function useAdminShippingZones() {
  return useQuery({
    queryKey: adminKeys.shippingZones(),
    queryFn: () => fetchAdminShippingZones(),
  });
}

export function useCreateAdminShippingZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<import("@givvly/contracts").ShippingZone, "id">) =>
      createAdminShippingZone(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.shippingZones() });
      queryClient.invalidateQueries({ queryKey: ["catalog", "shipping-zones"] });
    },
  });
}

export function useUpdateAdminShippingZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Omit<import("@givvly/contracts").ShippingZone, "id">>;
    }) => updateAdminShippingZone(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.shippingZones() });
      queryClient.invalidateQueries({ queryKey: ["catalog", "shipping-zones"] });
    },
  });
}

export function useDeleteAdminShippingZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAdminShippingZone(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.shippingZones() });
      queryClient.invalidateQueries({ queryKey: ["catalog", "shipping-zones"] });
    },
  });
}

export function useCreateAdminVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Parameters<typeof createAdminVendor>[0]) =>
      createAdminVendor(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.vendors() });
    },
  });
}

export function useUpdateAdminVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      vendorId,
      payload,
    }: {
      vendorId: string;
      payload: Parameters<typeof updateAdminVendor>[1];
    }) => updateAdminVendor(vendorId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.vendors() });
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useDeleteAdminVendor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vendorId: string) => deleteAdminVendor(vendorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.vendors() });
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useRecalculateVendorPrices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vendorId: string) => recalculateVendorPrices(vendorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.products() });
    },
  });
}

export function useForwardOrderToVendor() {
  return useMutation({
    mutationFn: ({
      orderId,
      vendorId,
      channel,
    }: {
      orderId: string;
      vendorId?: string;
      channel: "EMAIL" | "WHATSAPP";
    }) => forwardOrderToVendor(orderId, { vendorId, channel }),
  });
}

export function useIssueAdminRefund() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: issueAdminRefund,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.orders() });
      queryClient.invalidateQueries({ queryKey: adminKeys.payments() });
      queryClient.invalidateQueries({ queryKey: adminKeys.ledger() });
      if (data.orderId) {
        queryClient.invalidateQueries({
          queryKey: adminKeys.orderDetail(data.orderId),
        });
      }
    },
  });
}

export function useAdminPermissionCatalog(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.permissions(),
    queryFn: () => fetchAdminPermissionCatalog(),
    enabled: options?.enabled ?? true,
  });
}

export function useAdminRoles(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.roles(),
    queryFn: () => fetchAdminRoles(),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateAdminRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.roles() });
    },
  });
}

export function useUpdateAdminRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { name?: string; description?: string | null; permissions?: string[] };
    }) => updateAdminRole(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.roles() });
    },
  });
}

export function useDeleteAdminRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAdminRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.roles() });
    },
  });
}

export function useAssignUserAdminRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      role,
      adminRoleId,
    }: {
      userId: string;
      role: "USER" | "ADMIN";
      adminRoleId?: string | null;
    }) => assignUserAdminRole(userId, { role, adminRoleId }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.roles() });
      queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      queryClient.invalidateQueries({
        queryKey: adminKeys.userDetail(variables.userId),
      });
    },
  });
}

export function useAdminDiscounts(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminKeys.discounts(),
    queryFn: () => fetchAdminDiscounts(),
    enabled: options?.enabled ?? true,
  });
}

export function useCreateAdminDiscount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAdminDiscount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.discounts() });
    },
  });
}

export function useUpdateAdminDiscount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof updateAdminDiscount>[1];
    }) => updateAdminDiscount(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.discounts() });
    },
  });
}

export function useDeleteAdminDiscount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteAdminDiscount(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.discounts() });
    },
  });
}

