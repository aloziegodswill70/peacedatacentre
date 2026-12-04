import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

const DEFAULT_CATEGORIES = [
  "Proof of ID",
  "Proof of Benefits (DWP)",
  "GP Letter",
  "Tenancy",
  "Home Office Letter",
  "Birth Certificate",
  "Other",
];

function response(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function getOrganizationAccess(slug: string) {
  const user = await getCurrentUser();

  if (!user) {
    return { error: "Authentication required.", status: 401 as const };
  }

  const membership = user.memberships.find(
    (item) => item.organization.slug === slug,
  );

  if (!membership) {
    return { error: "Organization access denied.", status: 403 as const };
  }

  return { user, organization: membership.organization, membership };
}

async function ensureDefaultCategories(organizationId: string) {
  await prisma.$transaction(async (tx) => {
    const count = await tx.documentCategory.count({
      where: { organizationId },
    });

    if (count !== 0) return;

    await tx.documentCategory.createMany({
      data: DEFAULT_CATEGORIES.map((name, index) => ({
        organizationId,
        name,
        normalizedName: name.toLowerCase(),
        isSystem: true,
        sortOrder: index,
      })),
      skipDuplicates: true,
    });
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
    }

    await ensureDefaultCategories(access.organization.id);

    const includeInactive =
      new URL(request.url).searchParams.get("includeInactive") === "1" &&
      MANAGER_ROLES.includes(access.membership.role);

    const categories = await prisma.documentCategory.findMany({
      where: {
        organizationId: access.organization.id,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        isActive: true,
        isSystem: true,
        sortOrder: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return response({ categories });
  } catch (error) {
    console.error("Load document categories error:", error);
    return response(
      { message: "Unable to load document categories." },
      500,
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
    }

    if (!MANAGER_ROLES.includes(access.membership.role)) {
      return response(
        { message: "You do not have permission to manage document categories." },
        403,
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response({ message: "Please submit a valid request." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ message: "Invalid category details." }, 400);
    }

    const payload = body as Record<string, unknown>;
    const name =
      typeof payload.name === "string"
        ? payload.name.trim().replace(/\s+/g, " ")
        : "";

    if (name.length < 2 || name.length > 80) {
      return response(
        { message: "Category names must contain between 2 and 80 characters." },
        400,
      );
    }

    const normalizedName = name.toLowerCase();

    const existing = await prisma.documentCategory.findFirst({
      where: {
        organizationId: access.organization.id,
        normalizedName,
      },
      select: { id: true },
    });

    if (existing) {
      return response(
        { message: "A category with this name already exists." },
        409,
      );
    }

    const sortOrder = await prisma.documentCategory.count({
      where: { organizationId: access.organization.id },
    });

    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.documentCategory.create({
        data: {
          organizationId: access.organization.id,
          name,
          normalizedName,
          isSystem: false,
          sortOrder,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "DOCUMENT_CATEGORY_CREATED",
          entityType: "DocumentCategory",
          entityId: created.id,
          metadata: { name },
        },
      });

      return created;
    });

    return response({ message: "Document category created.", category }, 201);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return response(
        { message: "A category with this name already exists." },
        409,
      );
    }

    console.error("Create document category error:", error);
    return response(
      { message: "Unable to create document category." },
      500,
    );
  }
}