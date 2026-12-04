import { requireOrganizationContext } from "@/lib/authorization";
import DashboardNavigation from "./DashboardNavigation";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

export default async function OrganizationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { user, organization, membership } =
    await requireOrganizationContext(slug);

  const isManager = MANAGER_ROLES.includes(membership.role);

  return (
    <DashboardNavigation
      slug={organization.slug}
      organizationName={organization.name}
      userName={user.name || ""}
      userEmail={user.email}
      role={membership.role}
      isManager={isManager}
    >
      {children}
    </DashboardNavigation>
  );
}
