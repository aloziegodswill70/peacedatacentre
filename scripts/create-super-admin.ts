import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.env.PDC_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.PDC_SUPER_ADMIN_NAME?.trim();
  const password = process.env.PDC_SUPER_ADMIN_PASSWORD;

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("A valid PDC_SUPER_ADMIN_EMAIL is required.");
  }

  if (!name || name.length < 2 || name.length > 120) {
    throw new Error("PDC_SUPER_ADMIN_NAME must contain 2–120 characters.");
  }

  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("Password must contain 12–128 characters.");
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });

  const prisma = new PrismaClient({ adapter });

  try {
    const existingAdmin = await prisma.user.findFirst({
      where: { platformRole: "SUPER_ADMIN" },
      select: { id: true },
    });

    if (existingAdmin) {
      throw new Error(
        "A platform administrator already exists. Bootstrap is disabled.",
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new Error(
        "This email already belongs to a user. Use a different email.",
      );
    }

    const passwordHash = await hash(password, 12);

    await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        platformRole: "SUPER_ADMIN",
      },
    });

    console.log("Platform administrator created successfully.");
    console.log(`Administrator email: ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Administrator setup failed.",
  );
  process.exitCode = 1;
});

