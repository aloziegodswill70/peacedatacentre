import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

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

  if (!MANAGER_ROLES.includes(membership.role)) {
    return {
      error: "You do not have permission to manage document categories.",
      status: 403 as const,
    };
  }

  return { user, organization: membership.organization };
}

export async function PATCH(
  request: Request,
  {
    params,
  }: { params: Promise<{ slug: string; categoryId: string }> },
) {
  try {
    const { slug, categoryId } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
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

    const updateData: {
      name?: string;
      normalizedName?: string;
      isActive?: boolean;
    } = {};

    if (Object.prototype.hasOwnProperty.call(payload, "name")) {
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

      updateData.name = name;
      updateData.normalizedName = name.toLowerCase();
    }

    if (Object.prototype.hasOwnProperty.call(payload, "isActive")) {
      if (typeof payload.isActive !== "boolean") {
        return response({ message: "Invalid category status." }, 400);
      }

      updateData.isActive = payload.isActive;
    }

    if (Object.keys(updateData).length === 0) {
      return response(
        { message: "Provide a category name or activation status to update." },
        400,
      );
    }

    const existing = await prisma.documentCategory.findFirst({
      where: {
        id: categoryId,
        organizationId: access.organization.id,
      },
      select: { id: true, name: true, isActive: true },
    });

    if (!existing) {
      return response({ message: "Document category not found." }, 404);
    }

    const category = await prisma.$transaction(async (tx) => {
      const updated = await tx.documentCategory.update({
        where: { id: existing.id },
        data: updateData,
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "DOCUMENT_CATEGORY_UPDATED",
          entityType: "DocumentCategory",
          entityId: updated.id,
          metadata: {
            previousName: existing.name,
            name: updated.name,
            previousIsActive: existing.isActive,
            isActive: updated.isActive,
          },
        },
      });

      return updated;
    });

    return response({ message: "Document category updated.", category });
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

    console.error("Update document category error:", error);
    return response(
      { message: "Unable to update document category." },
      500,
    );
  }
}