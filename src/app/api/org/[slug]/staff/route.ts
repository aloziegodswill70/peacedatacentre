import { createHash, randomBytes } from "node:crypto";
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
    membership,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response(
        { message: access.error },
        access.status,
      );
    }

    const [memberships, invitations] = await Promise.all([
      prisma.membership.findMany({
        where: {
          organizationId: access.organization.id,
        },
        orderBy: [
          { role: "asc" },
          { createdAt: "asc" },
        ],
        select: {
          id: true,
          role: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          clientAssignments: {
            where: {
              organizationId: access.organization.id,
            },
            orderBy: {
              createdAt: "desc",
            },
            select: {
              client: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  clientReference: true,
                  status: true,
                },
              },
            },
          },
        },
      }),

      prisma.organizationInvitation.findMany({
        where: {
          organizationId: access.organization.id,
          acceptedAt: null,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          email: true,
          role: true,
          expiresAt: true,
          createdAt: true,
          invitedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    const userIds = memberships.map((item) => item.user.id);

    const submissionGroups = userIds.length
      ? await prisma.formSubmission.groupBy({
          by: ["submittedById", "clientId"],
          where: {
            organizationId: access.organization.id,
            submittedById: { in: userIds },
          },
          _count: {
            _all: true,
          },
        })
      : [];

    const activity = new Map<
      string,
      { submissionCount: number; clientIds: Set<string> }
    >();

    for (const group of submissionGroups) {
      if (!group.submittedById) continue;

      const current = activity.get(group.submittedById) ?? {
        submissionCount: 0,
        clientIds: new Set<string>(),
      };

      current.submissionCount += group._count._all;
      current.clientIds.add(group.clientId);

      activity.set(group.submittedById, current);
    }

    const members = memberships.map((item) => {
      const stats = activity.get(item.user.id);

      return {
        id: item.id,
        userId: item.user.id,
        name: item.user.name,
        email: item.user.email,
        role: item.role,
        status: item.status,
        joinedAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
        activity: {
          submissionCount: stats?.submissionCount ?? 0,
          clientsWorkedOn: stats?.clientIds.size ?? 0,
        },
        assignedClients: item.clientAssignments.map((assignment) => ({
          id: assignment.client.id,
          name: `${assignment.client.firstName} ${assignment.client.lastName}`,
          clientReference: assignment.client.clientReference,
          status: assignment.client.status,
        })),
      };
    });

    const pendingInvitations = invitations.map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status:
        invitation.expiresAt > new Date()
          ? "PENDING"
          : "EXPIRED",
      expiresAt: invitation.expiresAt.toISOString(),
      createdAt: invitation.createdAt.toISOString(),
      invitedBy: invitation.invitedBy.name || invitation.invitedBy.email,
    }));

    return response({
      members,
      invitations: pendingInvitations,
      summary: {
        totalMembers: members.length,
        activeMembers: members.filter(
          (item) => item.status === "ACTIVE",
        ).length,
        suspendedMembers: members.filter(
          (item) => item.status === "SUSPENDED",
        ).length,
        pendingInvitations: pendingInvitations.filter(
          (item) => item.status === "PENDING",
        ).length,
      },
    });
  } catch (error) {
    console.error("Load organization staff error:", error);

    return response(
      { message: "Unable to load organization staff." },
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
      return response(
        { message: access.error },
        access.status,
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response(
        { message: "Please submit a valid request." },
        400,
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response(
        { message: "Invalid invitation details." },
        400,
      );
    }

    const payload = body as Record<string, unknown>;
    const email =
      typeof payload.email === "string"
        ? payload.email.trim().toLowerCase()
        : "";

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return response(
        { message: "Enter a valid staff email address." },
        400,
      );
    }


    const existingInvitation =
      await prisma.organizationInvitation.findFirst({
        where: {
          organizationId: access.organization.id,
          email,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });

    if (existingInvitation) {
      return response(
        {
          message:
            "A valid invitation already exists for this email address.",
        },
        409,
      );
    }

    const invitationToken = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(invitationToken)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );

    const invitation = await prisma.$transaction(async (tx) => {
      const created = await tx.organizationInvitation.create({
        data: {
          organizationId: access.organization.id,
          email,
          role: "STAFF",
          tokenHash,
          expiresAt,
          invitedById: access.user.id,
        },
        select: {
          id: true,
          email: true,
          role: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "STAFF_INVITED",
          entityType: "OrganizationInvitation",
          entityId: created.id,
          metadata: {
            email,
            role: "STAFF",
            expiresAt: expiresAt.toISOString(),
          },
        },
      });

      return created;
    });

    const configuredBaseUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin;

    const invitationUrl = new URL(
      `/accept-invitation?token=${invitationToken}`,
      configuredBaseUrl,
    ).toString();

    return response(
      {
        message: "Staff invitation created successfully.",
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt.toISOString(),
          createdAt: invitation.createdAt.toISOString(),
        },
        invitationUrl,
      },
      201,
    );
  } catch (error) {
    console.error("Create staff invitation error:", error);

    return response(
      { message: "Unable to create staff invitation." },
      500,
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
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
      return response({ message: "Invalid invitation details." }, 400);
    }

    const payload = body as Record<string, unknown>;
    const invitationId =
      typeof payload.invitationId === "string"
        ? payload.invitationId.trim()
        : "";

    if (!invitationId || payload.action !== "RESEND") {
      return response({ message: "Invalid invitation action." }, 400);
    }

    const invitation = await prisma.organizationInvitation.findFirst({
      where: {
        id: invitationId,
        organizationId: access.organization.id,
        acceptedAt: null,
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    if (!invitation) {
      return response(
        { message: "This invitation no longer exists or has already been accepted." },
        404,
      );
    }

    const invitationToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256")
      .update(invitationToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          organizationId: access.organization.id,
          acceptedAt: null,
        },
        data: {
          tokenHash,
          expiresAt,
        },
      });

      if (updated.count !== 1) {
        throw new Error("INVITATION_NO_LONGER_AVAILABLE");
      }

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "STAFF_INVITATION_RESENT",
          entityType: "OrganizationInvitation",
          entityId: invitation.id,
          metadata: {
            email: invitation.email,
            expiresAt: expiresAt.toISOString(),
          },
        },
      });
    });

    const configuredBaseUrl =
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      new URL(request.url).origin;

    const invitationUrl = new URL(
      `/accept-invitation?token=${invitationToken}`,
      configuredBaseUrl,
    ).toString();

    return response({
      message: "A new invitation link has been generated. The previous link is now invalid.",
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        expiresAt: expiresAt.toISOString(),
      },
      invitationUrl,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_NO_LONGER_AVAILABLE") {
      return response(
        { message: "This invitation has already been accepted or changed. Refresh the directory." },
        409,
      );
    }

    console.error("Resend staff invitation error:", error);

    return response(
      { message: "Unable to resend this invitation." },
      500,
    );
  }
}


export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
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
      return response({ message: "Invalid invitation details." }, 400);
    }

    const payload = body as Record<string, unknown>;
    const invitationId =
      typeof payload.invitationId === "string"
        ? payload.invitationId.trim()
        : "";

    if (!invitationId) {
      return response({ message: "Invitation ID is required." }, 400);
    }

    await prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: {
          id: invitationId,
          organizationId: access.organization.id,
          acceptedAt: null,
        },
        select: {
          id: true,
          email: true,
        },
      });

      if (!invitation) {
        throw new Error("INVITATION_NO_LONGER_AVAILABLE");
      }

      const deleted = await tx.organizationInvitation.deleteMany({
        where: {
          id: invitation.id,
          organizationId: access.organization.id,
          acceptedAt: null,
        },
      });

      if (deleted.count !== 1) {
        throw new Error("INVITATION_NO_LONGER_AVAILABLE");
      }

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "STAFF_INVITATION_CANCELLED",
          entityType: "OrganizationInvitation",
          entityId: invitation.id,
          metadata: {
            email: invitation.email,
          },
        },
      });
    });

    return response({
      message: "Staff invitation cancelled successfully.",
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_NO_LONGER_AVAILABLE") {
      return response(
        { message: "This invitation no longer exists or has already been accepted." },
        404,
      );
    }

    console.error("Cancel staff invitation error:", error);

    return response(
      { message: "Unable to cancel this invitation." },
      500,
    );
  }
}

