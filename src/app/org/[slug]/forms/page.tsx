import { notFound, redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import FormsManager from "./FormsManager";

export default async function OrganizationFormsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { organization, membership } = await requireOrganizationContext(slug);

  if (!["OWNER", "ADMIN", "MANAGER"].includes(membership.role)) {
    redirect("/unauthorized");
  }

  const forms = await prisma.form.findMany({
    where: {
      organizationId: organization.id,
    },
    orderBy: {
      updatedAt: "desc",
    },
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          versions: true,
          submissions: true,
        },
      },
    },
  });

  if (!organization) notFound();

  return (
    <FormsManager
      slug={organization.slug}
      organizationName={organization.name}
      initialForms={forms.map((form) => ({
        ...form,
        createdAt: form.createdAt.toISOString(),
        updatedAt: form.updatedAt.toISOString(),
      }))}
    />
  );
}

