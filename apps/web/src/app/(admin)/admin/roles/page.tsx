import { PageHeader } from "@/components/shared/PageHeader";
import { RolesManagementView } from "@/features/admin";

export default function AdminRolesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Staff Permissions"
        description="Define dynamic admin roles with granular read/write permissions and manage team access across the Givvly Operations Console."
      />
      <RolesManagementView />
    </div>
  );
}
