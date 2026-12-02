import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ slug: string; clientId: string }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

async function getClientAccess(slug: string, clientId: string) {
  const user = await getCurrentUser();

  if (!user) {
    return {
      error: NextResponse.json(
        { message: "Authentication required." },
        { status: 401 },
      ),
    };
  }

  const membership = user.memberships.find(
    (item) => item.organization.slug === slug,
  );

  if (!membership) {
    return {
      error: NextResponse.json(
        { message: "You do not have access to this organization." },
        { status: 403 },
      ),
    };
  }

  const isManager = MANAGER_ROLES.includes(membership.role);

  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId: membership.organization.id,
      ...(!isManager
        ? {
            assignments: {
              some: {
                organizationId: membership.organization.id,
                membershipId: membership.id,
              },
            },
          }
        : {}),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      clientReference: true,
    },
  });

  if (!client) {
    return {
      error: NextResponse.json(
        { message: "Client not found or you do not have access." },
        { status: 404 },
      ),
    };
  }

  return {
    user,
    organizationId: membership.organization.id,
    isManager,
    client,
  };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    const assignments = await prisma.clientFormAssignment.findMany({
      where: {
        organizationId: access.organizationId,
        clientId: access.client.id,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        form: {
          select: {
            id: true,
            name: true,
            description: true,
            status: true,
            versions: {
              where: { publishedAt: { not: null } },
              orderBy: { version: "desc" },
              take: 1,
              select: {
                id: true,
                version: true,
                publishedAt: true,
              },
            },
          },
        },
        assignedBy: {
          select: { name: true, email: true },
        },
      },
    });

    const assignedFormIds = assignments.map((item) => item.form.id);

    const availableForms = access.isManager
      ? await prisma.form.findMany({
          where: {
            organizationId: access.organizationId,
            status: "PUBLISHED",
            versions: {
              some: { publishedAt: { not: null } },
            },
            id: { notIn: assignedFormIds },
          },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            description: true,
            versions: {
              where: { publishedAt: { not: null } },
              orderBy: { version: "desc" },
              take: 1,
              select: {
                id: true,
                version: true,
                publishedAt: true,
              },
            },
          },
        })
      : [];

    return NextResponse.json({
      client: access.client,
      assignments: assignments
        .filter(
          (item) =>
            access.isManager ||
            (item.form.status === "PUBLISHED" &&
              item.form.versions.length > 0),
        )
        .map((item) => ({
          id: item.id,
          assignedAt: item.createdAt,
          assignedBy:
            item.assignedBy?.name ||
            item.assignedBy?.email ||
            "Unknown",
          form: {
            id: item.form.id,
            name: item.form.name,
            description: item.form.description,
            status: item.form.status,
            publishedVersion: item.form.versions[0] ?? null,
          },
        })),
      availableForms: availableForms.map((form) => ({
        id: form.id,
        name: form.name,
        description: form.description,
        publishedVersion: form.versions[0],
      })),
    });
  } catch (error) {
    console.error("Load client form assignments error:", error);

    return NextResponse.json(
      { message: "Unable to load client form assignments." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    if (!access.isManager) {
      return NextResponse.json(
        { message: "Only organization managers can assign forms." },
        { status: 403 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid form assignment details." },
        { status: 400 },
      );
    }

    const formId =
      typeof (body as Record<string, unknown>).formId === "string"
        ? ((body as Record<string, unknown>).formId as string).trim()
        : "";

    if (!formId) {
      return NextResponse.json(
        { message: "Select a form to assign." },
        { status: 400 },
      );
    }

    const form = await prisma.form.findFirst({
      where: {
        id: formId,
        organizationId: access.organizationId,
        status: "PUBLISHED",
        versions: {
          some: { publishedAt: { not: null } },
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!form) {
      return NextResponse.json(
        { message: "Only published organization forms can be assigned." },
        { status: 404 },
      );
    }

    const existing = await prisma.clientFormAssignment.findUnique({
      where: {
        clientId_formId: {
          clientId: access.client.id,
          formId: form.id,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { message: "This form is already assigned to the client." },
        { status: 409 },
      );
    }

    const assignment = await prisma.$transaction(async (tx) => {
      const created = await tx.clientFormAssignment.create({
        data: {
          organizationId: access.organizationId,
          clientId: access.client.id,
          formId: form.id,
          assignedById: access.user.id,
        },
        select: {
          id: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "CLIENT_FORM_ASSIGNED",
          entityType: "ClientFormAssignment",
          entityId: created.id,
          metadata: {
            clientId: access.client.id,
            clientReference: access.client.clientReference,
            clientName: `${access.client.firstName} ${access.client.lastName}`,
            formId: form.id,
            formName: form.name,
          },
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Form assigned to client successfully.",
        assignment: {
          id: assignment.id,
          assignedAt: assignment.createdAt,
          form: { id: form.id, name: form.name },
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Assign form to client error:", error);

    return NextResponse.json(
      { message: "Unable to assign this form to the client." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    if (!access.isManager) {
      return NextResponse.json(
        { message: "Only organization managers can remove form assignments." },
        { status: 403 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid form assignment details." },
        { status: 400 },
      );
    }

    const formId =
      typeof (body as Record<string, unknown>).formId === "string"
        ? ((body as Record<string, unknown>).formId as string).trim()
        : "";

    if (!formId) {
      return NextResponse.json(
        { message: "Identify the form assignment to remove." },
        { status: 400 },
      );
    }

    const assignment = await prisma.clientFormAssignment.findFirst({
      where: {
        organizationId: access.organizationId,
        clientId: access.client.id,
        formId,
      },
      select: {
        id: true,
        form: { select: { id: true, name: true } },
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { message: "This form is not assigned to the client." },
        { status: 404 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "CLIENT_FORM_UNASSIGNED",
          entityType: "ClientFormAssignment",
          entityId: assignment.id,
          metadata: {
            clientId: access.client.id,
            clientReference: access.client.clientReference,
            formId: assignment.form.id,
            formName: assignment.form.name,
          },
        },
      });

      await tx.clientFormAssignment.delete({
        where: { id: assignment.id },
      });
    });

    return NextResponse.json({
      message:
        "Form assignment removed. Existing drafts and submissions have been preserved.",
    });
  } catch (error) {
    console.error("Remove client form assignment error:", error);

    return NextResponse.json(
      { message: "Unable to remove this form assignment." },
      { status: 500 },
    );
  }
}
