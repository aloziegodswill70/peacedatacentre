import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import StaffManager from "./StaffManager";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

export default async function StaffDirectoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { organization, membership } =
    await requireOrganizationContext(slug);

  if (!MANAGER_ROLES.includes(membership.role)) {
    redirect(`/org/${encodeURIComponent(slug)}`);
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <StaffManager
        slug={slug}
        organizationName={organization.name}
      />
    </div>
  );
}
