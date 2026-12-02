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
      error: "You do not have permission to manage client assignments.",
      status: 403 as const,
    };
  }

  return {
    user,
    organization: membership.organization,
  };
}

async function getClient(
  organizationId: string,
  clientId: string,
) {
  return prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      clientReference: true,
    },
  });
}

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ slug: string; clientId: string }>;
  },
) {
  try {
    const { slug, clientId } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
    }

    const client = await getClient(access.organization.id, clientId);

    if (!client) {
      return response({ message: "Client not found." }, 404);
    }

    const [staff, assignments] = await Promise.all([
      prisma.membership.findMany({
        where: {
          organizationId: access.organization.id,
          role: "STAFF",
          status: "ACTIVE",
        },
        orderBy: {
          user: { name: "asc" },
        },
        select: {
          id: true,
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      }),

      prisma.clientAssignment.findMany({
        where: {
          organizationId: access.organization.id,
          clientId,
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          createdAt: true,
          membership: {
            select: {
              id: true,
              role: true,
              status: true,
              user: {
                select: {
                  name: true,
                  email: true,
                },
              },
            },
          },
          assignedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return response({
      client,
      availableStaff: staff.map((item) => ({
        membershipId: item.id,
        name: item.user.name,
        email: item.user.email,
      })),
      assignments: assignments.map((item) => ({
        id: item.id,
        membershipId: item.membership.id,
        name: item.membership.user.name,
        email: item.membership.user.email,
        role: item.membership.role,
        membershipStatus: item.membership.status,
        assignedAt: item.createdAt.toISOString(),
        assignedBy:
          item.assignedBy?.name || item.assignedBy?.email || null,
      })),
    });
  } catch (error) {
    console.error("Load client assignments error:", error);

    return response(
      { message: "Unable to load client assignments." },
      500,
    );
  }
}

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ slug: string; clientId: string }>;
  },
) {
  try {
    const { slug, clientId } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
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
        { message: "Invalid assignment details." },
        400,
      );
    }

    const membershipId =
      typeof (body as Record<string, unknown>).membershipId === "string"
        ? ((body as Record<string, unknown>).membershipId as string).trim()
        : "";

    if (!membershipId) {
      return response(
        { message: "Select a staff member to assign." },
        400,
      );
    }

    const client = await getClient(access.organization.id, clientId);

    if (!client) {
      return response({ message: "Client not found." }, 404);
    }

    const staffMembership = await prisma.membership.findFirst({
      where: {
        id: membershipId,
        organizationId: access.organization.id,
        role: "STAFF",
        status: "ACTIVE",
      },
      select: {
        id: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!staffMembership) {
      return response(
        {
          message:
            "The selected staff member is unavailable. Only active staff can be assigned.",
        },
        400,
      );
    }

    const existing = await prisma.clientAssignment.findFirst({
      where: {
        organizationId: access.organization.id,
        clientId,
        membershipId,
      },
      select: { id: true },
    });

    if (existing) {
      return response(
        { message: "This staff member is already assigned to the client." },
        409,
      );
    }

    const assignment = await prisma.$transaction(async (tx) => {
      const created = await tx.clientAssignment.create({
        data: {
          organizationId: access.organization.id,
          clientId,
          membershipId,
          assignedById: access.user.id,
        },
        select: {
          id: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "CLIENT_STAFF_ASSIGNED",
          entityType: "ClientAssignment",
          entityId: created.id,
          metadata: {
            clientId,
            clientReference: client.clientReference,
            clientName: `${client.firstName} ${client.lastName}`,
            membershipId,
            staffUserId: staffMembership.user.id,
            staffName: staffMembership.user.name,
            staffEmail: staffMembership.user.email,
          },
        },
      });

      return created;
    });

    return response(
      {
        message: "Staff member assigned successfully.",
        assignment: {
          id: assignment.id,
          membershipId,
          name: staffMembership.user.name,
          email: staffMembership.user.email,
          assignedAt: assignment.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    console.error("Assign staff to client error:", error);

    return response(
      { message: "Unable to assign staff to this client." },
      500,
    );
  }
}

export async function DELETE(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ slug: string; clientId: string }>;
  },
) {
  try {
    const { slug, clientId } = await params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) {
      return response({ message: access.error }, access.status);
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
        { message: "Invalid assignment details." },
        400,
      );
    }

    const membershipId =
      typeof (body as Record<string, unknown>).membershipId === "string"
        ? ((body as Record<string, unknown>).membershipId as string).trim()
        : "";

    if (!membershipId) {
      return response(
        { message: "The staff assignment could not be identified." },
        400,
      );
    }

    const assignment = await prisma.clientAssignment.findFirst({
      where: {
        organizationId: access.organization.id,
        clientId,
        membershipId,
      },
      select: {
        id: true,
        membership: {
          select: {
            id: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        client: {
          select: {
            firstName: true,
            lastName: true,
            clientReference: true,
          },
        },
      },
    });

    if (!assignment) {
      return response(
        { message: "This staff member is not assigned to the client." },
        404,
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          organizationId: access.organization.id,
          userId: access.user.id,
          action: "CLIENT_STAFF_UNASSIGNED",
          entityType: "ClientAssignment",
          entityId: assignment.id,
          metadata: {
            clientId,
            clientReference: assignment.client.clientReference,
            clientName: `${assignment.client.firstName} ${assignment.client.lastName}`,
            membershipId,
            staffUserId: assignment.membership.user.id,
            staffName: assignment.membership.user.name,
            staffEmail: assignment.membership.user.email,
          },
        },
      });

      await tx.clientAssignment.delete({
        where: { id: assignment.id },
      });
    });

    return response({
      message: "Staff assignment removed successfully.",
    });
  } catch (error) {
    console.error("Remove client staff assignment error:", error);

    return response(
      { message: "Unable to remove this staff assignment." },
      500,
    );
  }
}
