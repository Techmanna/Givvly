import { PageHeader } from "@/components/shared/PageHeader";
import { DiscountManagementView } from "@/features/admin";

export default function AdminDiscountsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Discounts & Promotions"
        description="Configure multi-item bundle discounts, cart threshold offers, and product-specific promotions with built-in margin protection."
      />
      <DiscountManagementView />
    </div>
  );
}
