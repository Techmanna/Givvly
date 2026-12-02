import { PageHeader } from "@/components/shared/PageHeader";
import { WalletDashboardCard } from "@/features/wallet";

export default function WalletPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Givvly Wallet"
        description="Add money, pay instantly for gifts & airtime, send to friends, or withdraw to your bank."
      />

      <WalletDashboardCard />
    </div>
  );
}
