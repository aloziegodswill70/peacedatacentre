import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import DocumentCategoriesManager from "./DocumentCategoriesManager";

export default async function OrganizationDocumentCategoriesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { organization, membership } = await requireOrganizationContext(slug);

  if (!["OWNER", "ADMIN", "MANAGER"].includes(membership.role)) {
    redirect("/unauthorized");
  }

  return (
    <DocumentCategoriesManager
      slug={organization.slug}
      organizationName={organization.name}
    />
  );
}