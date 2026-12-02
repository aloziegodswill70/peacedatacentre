import { notFound, redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import FormEditor from "./FormEditor";

export default async function OrganizationFormEditorPage({
  params,
}: {
  params: Promise<{ slug: string; formId: string }>;
}) {
  const { slug, formId } = await params;
  const { organization, membership } = await requireOrganizationContext(slug);

  if (!["OWNER", "ADMIN", "MANAGER"].includes(membership.role)) {
    redirect("/unauthorized");
  }

  const form = await prisma.form.findFirst({
    where: {
      id: formId,
      organizationId: organization.id,
    },
    select: {
      id: true,
    },
  });

  if (!form) notFound();

  return (
    <FormEditor
      slug={organization.slug}
      formId={form.id}
    />
  );
}

