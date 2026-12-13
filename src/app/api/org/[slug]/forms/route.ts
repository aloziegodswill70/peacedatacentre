import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { getBeyondShelterTemplate } from "@/lib/forms/beyond-shelter-templates";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

async function getOrganizationAccess(slug: string) {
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

  return {
    user,
    organizationId: membership.organization.id,
    role: membership.role,
  };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can access form templates." },
        { status: 403 }
      );
    }

    const forms = await prisma.form.findMany({
      where: {
        organizationId: access.organizationId,
      },
      orderBy: {
        updatedAt: "desc",
      },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            versions: true,
            submissions: true,
          },
        },
      },
    });

    return NextResponse.json({ forms });
  } catch (error) {
    console.error("List organization forms error:", error);

    return NextResponse.json(
      { message: "Unable to load forms." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can create form templates." },
        { status: 403 }
      );
    }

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
        { message: "Invalid form details." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;
    const templateId =
      typeof data.templateId === "string" ? data.templateId.trim() : "";

    if (templateId) {
      const template = getBeyondShelterTemplate(templateId);

      if (!template) {
        return NextResponse.json(
          { message: "Template not found." },
          { status: 404 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const createdForm = await tx.form.create({
          data: {
            organizationId: access.organizationId,
            name: template.name,
            description: template.description,
          },
          select: {
            id: true,
            name: true,
            description: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        const version = await tx.formVersion.create({
          data: {
            formId: createdForm.id,
            version: 1,
            definition: template.definition as Prisma.InputJsonValue,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: access.organizationId,
            userId: access.user.id,
            action: "FORM_CREATED_FROM_TEMPLATE",
            entityType: "Form",
            entityId: createdForm.id,
            metadata: {
              name: createdForm.name,
              templateId: template.id,
              version: version.version,
            },
          },
        });

        return { form: createdForm, version };
      });

      return NextResponse.json(
        {
          message: "Template added to your forms successfully.",
          form: result.form,
          version: {
            id: result.version.id,
            version: result.version.version,
            definition: template.definition,
            publishedAt: result.version.publishedAt,
            createdAt: result.version.createdAt,
          },
        },
        { status: 201 }
      );
    }

    const name = typeof data.name === "string" ? data.name.trim() : "";
    const description =
      typeof data.description === "string"
        ? data.description.trim()
        : "";

    if (name.length < 3 || name.length > 120) {
      return NextResponse.json(
        { message: "Form name must be between 3 and 120 characters." },
        { status: 400 }
      );
    }

    if (description.length > 1000) {
      return NextResponse.json(
        { message: "Description must not exceed 1000 characters." },
        { status: 400 }
      );
    }

    const form = await prisma.$transaction(async (tx) => {
      const createdForm = await tx.form.create({
        data: {
          organizationId: access.organizationId,
          name,
          description: description || null,
        },
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_CREATED",
          entityType: "Form",
          entityId: createdForm.id,
          metadata: {
            name: createdForm.name,
          },
        },
      });

      return createdForm;
    });

    return NextResponse.json(
      {
        message: "Form created successfully.",
        form,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create organization form error:", error);

    return NextResponse.json(
      { message: "Unable to create form." },
      { status: 500 }
    );
  }
}
