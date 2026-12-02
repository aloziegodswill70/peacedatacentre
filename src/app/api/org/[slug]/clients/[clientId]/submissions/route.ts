import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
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
        { status: 401 }
      ),
    };
  }

  const membership = user.memberships.find(
    (item) => item.organization.slug === slug
  );

  if (!membership) {
    return {
      error: NextResponse.json(
        { message: "You do not have access to this organization." },
        { status: 403 }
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
        { status: 404 }
      ),
    };
  }

  return {
    user,
    membership,
    organizationId: membership.organization.id,
    isManager,
    client,
  };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    const submissionWhere = {
      organizationId: access.organizationId,
      clientId: access.client.id,
      ...(!access.isManager
        ? {
            OR: [
              { submittedById: access.user.id },
              { status: { not: "DRAFT" as const } },
            ],
          }
        : {}),
    };

    const [forms, submissions] = await Promise.all([
      prisma.clientFormAssignment.findMany({
        where: {
          organizationId: access.organizationId,
          clientId: access.client.id,
          form: {
            status: "PUBLISHED",
            versions: {
              some: {
                publishedAt: { not: null },
              },
            },
          },
        },
        orderBy: {
          form: {
            name: "asc",
          },
        },
        select: {
          form: {
            select: {
              id: true,
              name: true,
              description: true,
              versions: {
                where: {
                  publishedAt: { not: null },
                },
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
        },
      }),
      prisma.formSubmission.findMany({
        where: submissionWhere,
        orderBy: { updatedAt: "desc" },
        take: 100,
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          submittedAt: true,
          reviewedAt: true,
          submittedById: true,
          form: {
            select: {
              id: true,
              name: true,
            },
          },
          formVersion: {
            select: {
              version: true,
            },
          },
          submittedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      client: access.client,
      forms: forms
        .filter((assignment) => assignment.form.versions.length > 0)
        .map((assignment) => ({
          id: assignment.form.id,
          name: assignment.form.name,
          description: assignment.form.description,
          publishedVersion: assignment.form.versions[0],
        })),
      submissions,
    });
  } catch (error) {
    console.error("Load client submissions error:", error);

    return NextResponse.json(
      { message: "Unable to load client forms and submissions." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid form selection." },
        { status: 400 }
      );
    }

    const formId = (body as Record<string, unknown>).formId;

    if (typeof formId !== "string" || !formId.trim()) {
      return NextResponse.json(
        { message: "Select a valid form." },
        { status: 400 }
      );
    }

    const form = await prisma.form.findFirst({
      where: {
        id: formId,
        organizationId: access.organizationId,
        status: "PUBLISHED",
        clientAssignments: {
          some: {
            organizationId: access.organizationId,
            clientId: access.client.id,
          },
        },
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!form) {
      return NextResponse.json(
        { message: "This form is unavailable or has not been published." },
        { status: 404 }
      );
    }

    const publishedVersion = await prisma.formVersion.findFirst({
      where: {
        formId: form.id,
        publishedAt: { not: null },
      },
      orderBy: { version: "desc" },
      select: {
        id: true,
        version: true,
      },
    });

    if (!publishedVersion) {
      return NextResponse.json(
        { message: "This form has no published version." },
        { status: 409 }
      );
    }

    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.formSubmission.create({
        data: {
          organizationId: access.organizationId,
          formId: form.id,
          formVersionId: publishedVersion.id,
          clientId: access.client.id,
          submittedById: access.user.id,
          status: "DRAFT",
          data: {} as Prisma.InputJsonValue,
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          form: {
            select: {
              id: true,
              name: true,
            },
          },
          formVersion: {
            select: {
              version: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_SUBMISSION_DRAFT_CREATED",
          entityType: "Client",
          entityId: access.client.id,
          metadata: {
            submissionId: created.id,
            formId: form.id,
            formName: form.name,
            version: publishedVersion.version,
          },
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Form draft created successfully.",
        submission,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create client form submission error:", error);

    return NextResponse.json(
      { message: "Unable to start this form." },
      { status: 500 }
    );
  }
}

