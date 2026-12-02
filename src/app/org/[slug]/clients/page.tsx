import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import ClientManager from "./ClientManager";

export default async function OrganizationClientsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { organization, membership } = await requireOrganizationContext(slug);
  const canCreateClients = ["OWNER", "ADMIN", "MANAGER"].includes(membership.role);

  const clientWhere = {
    organizationId: organization.id,
    ...(canCreateClients
      ? {}
      : {
          assignments: {
            some: {
              organizationId: organization.id,
              membershipId: membership.id,
            },
          },
        }),
  };

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where: clientWhere,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 50,
      select: {
        id: true,
        clientReference: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.client.count({
      where: clientWhere,
    }),
  ]);

  return (
    <ClientManager
      slug={organization.slug}
      organizationName={organization.name}
      canCreateClients={canCreateClients}
      initialClients={clients.map((client) => ({
        ...client,
        dateOfBirth: client.dateOfBirth?.toISOString() ?? null,
        createdAt: client.createdAt.toISOString(),
      }))}
      initialTotal={total}
    />
  );
}



