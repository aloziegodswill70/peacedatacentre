import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function response(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function generateOrganizationCode(name: string): string {
  const normalized = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim();

  const words = normalized.split(/\s+/).filter(Boolean);

  if (!words.length) {
    throw new Error("INVALID_ORGANIZATION_NAME");
  }

  const firstLetters = words
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return firstLetters.slice(0, 6);
}

async function getUniqueOrganizationCode(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  name: string
): Promise<string> {
  const normalizedName = name.trim().toLowerCase();

  let baseCode: string;

  if (normalizedName === "brightpath community services") {
    baseCode = "BP";
  } else if (normalizedName === "beyond shelter") {
    baseCode = "BS";
  } else {
    baseCode = generateOrganizationCode(name);
  }

  const existing = await tx.organization.findUnique({
    where: { code: baseCode },
    select: { id: true },
  });

  if (!existing) return baseCode;

  for (let suffix = 2; suffix <= 9999; suffix++) {
    const candidate = `${baseCode.slice(0, 4)}${suffix}`;

    const conflict = await tx.organization.findUnique({
      where: { code: candidate },
      select: { id: true },
    });

    if (!conflict) return candidate;
  }

  throw new Error("ORGANIZATION_CODE_EXHAUSTED");
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getCurrentUser();

    if (!admin) {
      return response({ error: "Authentication required." }, 401);
    }

    if (admin.platformRole !== "SUPER_ADMIN") {
      return response({ error: "Platform administrator access required." }, 403);
    }

    const { id } = await params;

    if (!id || id.length > 128) {
      return response({ error: "Invalid application reference." }, 400);
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response({ error: "Please submit a valid request." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ error: "Invalid application action." }, 400);
    }

    const action = (body as Record<string, unknown>).action;

    if (action !== "approve" && action !== "reject") {
      return response({ error: "Unsupported application action." }, 400);
    }

    if (action === "reject") {
      const result = await prisma.organizationRegistration.updateMany({
        where: {
          id,
          status: "PENDING",
        },
        data: {
          status: "REJECTED",
          reviewedAt: new Date(),
        },
      });

      if (result.count === 0) {
        return response({
          error: "Application not found or it has already been reviewed.",
        }, 409);
      }

      return response({
        success: true,
        message: "The organization application has been rejected.",
      });
    }

    const invitationToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256")
      .update(invitationToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const organization = await prisma.$transaction(async (tx) => {
      const application = await tx.organizationRegistration.findFirst({
        where: {
          id,
          status: "PENDING",
        },
      });

      if (!application) {
        throw new Error("APPLICATION_NOT_PENDING");
      }

      const existingOrganization = await tx.organization.findUnique({
        where: { slug: application.proposedSlug },
        select: { id: true },
      });

      if (existingOrganization) {
        throw new Error("ORGANIZATION_SLUG_EXISTS");
      }

      const code = await getUniqueOrganizationCode(
        tx,
        application.organizationName
      );

      const createdOrganization = await tx.organization.create({
        data: {
          name: application.organizationName,
          code,
          slug: application.proposedSlug,
          email: application.email,
          phone: application.phone,
          status: "ACTIVE",
        },
        select: {
          id: true,
          name: true,
          code: true,
          slug: true,
        },
      });

      await tx.documentCategory.createMany({
        data: [
          "Proof of ID",
          "Proof of Benefits (DWP)",
          "GP Letter",
          "Tenancy",
          "Home Office Letter",
          "Birth Certificate",
          "Other",
        ].map((name, index) => ({
          organizationId: createdOrganization.id,
          name,
          normalizedName: name.toLowerCase(),
          isSystem: true,
          sortOrder: index,
        })),
      });
      await tx.organizationInvitation.create({
        data: {
          organizationId: createdOrganization.id,
          email: application.email,
          role: "OWNER",
          tokenHash,
          expiresAt,
          invitedById: admin.id,
        },
      });

      await tx.organizationRegistration.update({
        where: { id: application.id },
        data: {
          status: "APPROVED",
          reviewedAt: new Date(),
        },
      });

      return createdOrganization;
    });

    const invitationUrl = new URL(
      `/accept-invitation?token=${invitationToken}`,
      request.url
    ).toString();

    return response({
      success: true,
      message: "Organization approved and owner invitation created.",
      organization,
      invitationUrl,
      invitationExpiresAt: expiresAt.toISOString(),
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "APPLICATION_NOT_PENDING") {
        return response({
          error: "Application not found or it has already been reviewed.",
        }, 409);
      }

      if (error.message === "ORGANIZATION_SLUG_EXISTS") {
        return response({
          error: "This organization URL is already in use. Review the application before approving it.",
        }, 409);
      }
    }

    console.error("Platform application action failed:", error);

    return response({
      error: "Unable to process this application. Please try again.",
    }, 500);
  }
}
