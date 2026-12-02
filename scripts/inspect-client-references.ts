import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const organizations = await prisma.organization.findMany({
    select: {
      id: true,
      name: true,
      code: true,
      clients: {
        select: {
          id: true,
          clientReference: true,
        },
        orderBy: {
          clientReference: "asc",
        },
      },
    },
  });

  console.log(JSON.stringify(
    organizations.map((organization) => ({
      id: organization.id,
      name: organization.name,
      code: organization.code,
      clientCount: organization.clients.length,
      existingReferences: organization.clients,
    })),
    null,
    2,
  ));
}

main()
  .catch(console.error)
  .finally(async () => prisma.$disconnect());
