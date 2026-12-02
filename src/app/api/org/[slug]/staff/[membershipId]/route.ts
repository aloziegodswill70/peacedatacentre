import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

function response(
  data: Record<string, unknown>,
  status = 200,
) {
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
      error: "You do not have permission to manage organization staff.",
      status: 403 as const,
    };
  }

  return {
    user,
    organization: membership.organization,
  };
}

type RouteContext = {
  params: Promise<{
    slug: string;
    membershipId: string;
  }>;
};

export async function PATCH(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const { slug, membershipId } = await params;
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
      return response({ message: "Invalid staff status details." }, 400);
    }

    const status = (body as Record<string, unknown>).status;

    if (status !== "ACTIVE" && status !== "SUSPENDED") {
      return response(
        { message: "Status must be ACTIVE or SUSPENDED." },
        400,
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organizationId: access.organization.id,
        },
        select: {
          id: true,
          userId: true,
          role: true,
          status: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      if (!target) {
        throw new Error("STAFF_MEMBERSHIP_NOT_FOUND");
      }

      if (target.role !== "STAFF") {
        throw new Error("PROTECTED_MEMBERSHIP");
      }

      if (target.userId === access.user.id) {
        throw new Error("CANNOT_CHANGE_OWN_MEMBERSHIP");
      }

      if (target.status === status) {
        return {
          unchanged: true,
          status: target.status,
          name: target.user.name,
          email: target.user.email,
        };
      }

      await tx.membership.update({
        where: { id: target.id },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action:
            status === "SUSPENDED"
              ? "STAFF_SUSPENDED"
              : "STAFF_REACTIVATED",
          entityType: "Membership",
          entityId: target.id,
          metadata: {
            targetUserId: target.userId,
            name: target.user.name,
            email: target.user.email,
            previousStatus: target.status,
            newStatus: status,
          },
        },
      });

      return {
        unchanged: false,
        status,
        name: target.user.name,
        email: target.user.email,
      };
    });

    return response({
      message: result.unchanged
        ? "Staff membership already has that status."
        : result.status === "SUSPENDED"
          ? "Staff member suspended successfully."
          : "Staff member reactivated successfully.",
      staff: result,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "STAFF_MEMBERSHIP_NOT_FOUND") {
        return response({ message: "Staff membership not found." }, 404);
      }

      if (error.message === "PROTECTED_MEMBERSHIP") {
        return response(
          { message: "Only STAFF memberships can be changed here." },
          403,
        );
      }

      if (error.message === "CANNOT_CHANGE_OWN_MEMBERSHIP") {
        return response(
          { message: "You cannot change your own organization membership." },
          403,
        );
      }
    }

    console.error("Update staff membership error:", error);

    return response(
      { message: "Unable to update staff membership." },
      500,
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    const { slug, membershipId } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
    }

    const removed = await prisma.$transaction(async (tx) => {
      const target = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organizationId: access.organization.id,
        },
        select: {
          id: true,
          userId: true,
          role: true,
          status: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      if (!target) {
        throw new Error("STAFF_MEMBERSHIP_NOT_FOUND");
      }

      if (target.role !== "STAFF") {
        throw new Error("PROTECTED_MEMBERSHIP");
      }

      if (target.userId === access.user.id) {
        throw new Error("CANNOT_REMOVE_OWN_MEMBERSHIP");
      }

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "STAFF_MEMBERSHIP_REMOVED",
          entityType: "Membership",
          entityId: target.id,
          metadata: {
            targetUserId: target.userId,
            name: target.user.name,
            email: target.user.email,
            previousStatus: target.status,
            role: target.role,
          },
        },
      });

      await tx.membership.delete({
        where: { id: target.id },
      });

      return {
        name: target.user.name,
        email: target.user.email,
      };
    });

    return response({
      message: "Staff membership removed successfully.",
      staff: removed,
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "STAFF_MEMBERSHIP_NOT_FOUND") {
        return response({ message: "Staff membership not found." }, 404);
      }

      if (error.message === "PROTECTED_MEMBERSHIP") {
        return response(
          { message: "Only STAFF memberships can be removed here." },
          403,
        );
      }

      if (error.message === "CANNOT_REMOVE_OWN_MEMBERSHIP") {
        return response(
          { message: "You cannot remove your own organization membership." },
          403,
        );
      }
    }

    console.error("Remove staff membership error:", error);

    return response(
      { message: "Unable to remove staff membership." },
      500,
    );
  }
}
