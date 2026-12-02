import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function main() {
  const organization = await prisma.organization.findUnique({
    where: { slug: "brightpath-community-services" },
    select: {
      name: true,
      code: true,
      lastClientNumber: true,
      clients: {
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          clientReference: true,
          firstName: true,
          lastName: true,
          createdAt: true,
        },
      },
    },
  });

  console.log(JSON.stringify(organization, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
