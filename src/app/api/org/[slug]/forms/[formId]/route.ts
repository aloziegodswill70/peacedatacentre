import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ slug: string; formId: string }>;
};

type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "email"
  | "phone"
  | "yes_no"
  | "select"
  | "multiselect"
  | "checkbox"
  | "currency"
  | "signature"
  | "table";

type FormTableColumn = {
  id: string;
  label: string;
};

type FormField = {
  id: string;
  type: FieldType;
  label: string;
  helpText: string;
  required: boolean;
  options?: string[];
  columns?: FormTableColumn[];
};

type FormSection = {
  id: string;
  title: string;
  description: string;
  fields: FormField[];
};

type FormDefinition = {
  schemaVersion: 1;
  title: string;
  description: string;
  sections: FormSection[];
};

const FIELD_TYPES: FieldType[] = [
  "text",
  "textarea",
  "number",
  "date",
  "email",
  "phone",
  "yes_no",
  "select",
  "multiselect",
  "checkbox",
  "currency",
  "signature",
  "table",
];

function emptyDefinition(title: string, description: string | null): FormDefinition {
  return {
    schemaVersion: 1,
    title,
    description: description ?? "",
    sections: [
      {
        id: crypto.randomUUID(),
        title: "General information",
        description: "",
        fields: [],
      },
    ],
  };
}

function validateDefinition(value: unknown):
  | { valid: true; definition: FormDefinition }
  | { valid: false; message: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, message: "Invalid form definition." };
  }

  const input = value as Record<string, unknown>;

  if (input.schemaVersion !== 1) {
    return { valid: false, message: "Unsupported form definition version." };
  }

  if (typeof input.title !== "string" || input.title.trim().length < 3 || input.title.trim().length > 120) {
    return { valid: false, message: "Form title must contain between 3 and 120 characters." };
  }

  if (typeof input.description !== "string" || input.description.length > 1000) {
    return { valid: false, message: "Form description must not exceed 1000 characters." };
  }

  if (!Array.isArray(input.sections) || input.sections.length < 1 || input.sections.length > 40) {
    return { valid: false, message: "A form must contain between 1 and 40 sections." };
  }

  const usedIds = new Set<string>();
  const sections: FormSection[] = [];
  let totalFields = 0;

  for (const rawSection of input.sections) {
    if (!rawSection || typeof rawSection !== "object" || Array.isArray(rawSection)) {
      return { valid: false, message: "Invalid section." };
    }

    const section = rawSection as Record<string, unknown>;

    if (typeof section.id !== "string" || section.id.length < 1 || section.id.length > 100 || usedIds.has(section.id)) {
      return { valid: false, message: "Section identifiers must be unique and valid." };
    }
    usedIds.add(section.id);

    if (typeof section.title !== "string" || section.title.trim().length < 1 || section.title.length > 120) {
      return { valid: false, message: "Every section needs a title of no more than 120 characters." };
    }

    if (typeof section.description !== "string" || section.description.length > 500) {
      return { valid: false, message: "Section descriptions must not exceed 500 characters." };
    }

    if (!Array.isArray(section.fields)) {
      return { valid: false, message: "Section fields must be an array." };
    }

    const fields: FormField[] = [];

    for (const rawField of section.fields) {
      totalFields += 1;

      if (totalFields > 100) {
        return { valid: false, message: "A form cannot contain more than 100 fields." };
      }

      if (!rawField || typeof rawField !== "object" || Array.isArray(rawField)) {
        return { valid: false, message: "Invalid form field." };
      }

      const field = rawField as Record<string, unknown>;

      if (typeof field.id !== "string" || field.id.length < 1 || field.id.length > 100 || usedIds.has(field.id)) {
        return { valid: false, message: "Field identifiers must be unique and valid." };
      }
      usedIds.add(field.id);

      if (typeof field.type !== "string" || !FIELD_TYPES.includes(field.type as FieldType)) {
        return { valid: false, message: "A field uses an unsupported field type." };
      }

      if (typeof field.label !== "string" || field.label.trim().length < 1 || field.label.length > 160) {
        return { valid: false, message: "Every field needs a label of no more than 160 characters." };
      }

      if (typeof field.helpText !== "string" || field.helpText.length > 500) {
        return { valid: false, message: "Field help text must not exceed 500 characters." };
      }

      if (typeof field.required !== "boolean") {
        return { valid: false, message: "Field required settings must be true or false." };
      }

      const fieldType = field.type as FieldType;
      const needsOptions = fieldType === "select" || fieldType === "multiselect";
      let options: string[] | undefined;
      let columns: FormTableColumn[] | undefined;

      if (needsOptions) {
        if (!Array.isArray(field.options) || field.options.length < 1 || field.options.length > 50) {
          return { valid: false, message: "Choice fields need between 1 and 50 options." };
        }

        if (field.options.some((option) =>
          typeof option !== "string" || option.trim().length < 1 || option.length > 120
        )) {
          return { valid: false, message: "Each choice option must contain between 1 and 120 characters." };
        }

        options = field.options.map((option) => (option as string).trim());
      }

      if (fieldType === "table") {
        if (
          !Array.isArray(field.columns) ||
          field.columns.length < 1 ||
          field.columns.length > 8
        ) {
          return {
            valid: false,
            message: "Table fields need between 1 and 8 columns.",
          };
        }

        const usedColumnIds = new Set<string>();

        for (const rawColumn of field.columns) {
          if (
            !rawColumn ||
            typeof rawColumn !== "object" ||
            Array.isArray(rawColumn)
          ) {
            return { valid: false, message: "Invalid table column." };
          }

          const column = rawColumn as Record<string, unknown>;

          if (
            typeof column.id !== "string" ||
            column.id.trim().length < 1 ||
            column.id.length > 100 ||
            usedColumnIds.has(column.id.trim())
          ) {
            return {
              valid: false,
              message: "Table column identifiers must be unique and valid.",
            };
          }

          if (
            typeof column.label !== "string" ||
            column.label.trim().length < 1 ||
            column.label.length > 80
          ) {
            return {
              valid: false,
              message: "Table column labels must contain between 1 and 80 characters.",
            };
          }

          usedColumnIds.add(column.id.trim());
        }

        columns = field.columns.map((rawColumn) => {
          const column = rawColumn as Record<string, unknown>;

          return {
            id: (column.id as string).trim(),
            label: (column.label as string).trim(),
          };
        });
      }

      fields.push({
        id: field.id,
        type: fieldType,
        label: field.label.trim(),
        helpText: field.helpText,
        required: field.required,
        ...(options ? { options } : {}),
        ...(columns ? { columns } : {}),
      });
    }

    sections.push({
      id: section.id,
      title: section.title.trim(),
      description: section.description,
      fields,
    });
  }

  return {
    valid: true,
    definition: {
      schemaVersion: 1,
      title: input.title.trim(),
      description: input.description,
      sections,
    },
  };
}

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
    const { slug, formId } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can access the form editor." },
        { status: 403 }
      );
    }

    const form = await prisma.form.findFirst({
      where: {
        id: formId,
        organizationId: access.organizationId,
      },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        versions: {
          orderBy: { version: "desc" },
          take: 1,
          select: {
            id: true,
            version: true,
            definition: true,
            publishedAt: true,
            createdAt: true,
          },
        },
      },
    });

    if (!form) {
      return NextResponse.json({ message: "Form not found." }, { status: 404 });
    }

    if (form.status === "ARCHIVED") {
      return NextResponse.json({ message: "Archived forms cannot be edited." }, { status: 409 });
    }

    let currentVersion = form.versions[0];

    if (!currentVersion || currentVersion.publishedAt) {
      const definition = currentVersion
        ? currentVersion.definition
        : emptyDefinition(form.name, form.description);

      const nextVersion = (currentVersion?.version ?? 0) + 1;

      currentVersion = await prisma.formVersion.create({
        data: {
          formId: form.id,
          version: nextVersion,
          definition: definition as Prisma.InputJsonValue,
        },
        select: {
          id: true,
          version: true,
          definition: true,
          publishedAt: true,
          createdAt: true,
        },
      });
    }

    return NextResponse.json({
      form: {
        id: form.id,
        name: form.name,
        description: form.description,
        status: form.status,
      },
      version: currentVersion,
    });
  } catch (error) {
    console.error("Load form editor error:", error);

    return NextResponse.json(
      { message: "Unable to load the form editor." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, formId } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can edit form templates." },
        { status: 403 }
      );
    }

    const rawBody = await request.text();

    if (rawBody.length > 500_000) {
      return NextResponse.json({ message: "Form definition is too large." }, { status: 413 });
    }

    let body: unknown;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
    }

    const validation = validateDefinition((body as Record<string, unknown>).definition);

    if (!validation.valid) {
      return NextResponse.json({ message: validation.message }, { status: 400 });
    }

    const definition = validation.definition;

    const result = await prisma.$transaction(async (tx) => {
      const form = await tx.form.findFirst({
        where: {
          id: formId,
          organizationId: access.organizationId,
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!form) throw new Error("FORM_NOT_FOUND");
      if (form.status === "ARCHIVED") throw new Error("FORM_ARCHIVED");

      let draft = await tx.formVersion.findFirst({
        where: {
          formId: form.id,
          publishedAt: null,
        },
        orderBy: { version: "desc" },
      });

      if (!draft) {
        const latest = await tx.formVersion.findFirst({
          where: { formId: form.id },
          orderBy: { version: "desc" },
        });

        draft = await tx.formVersion.create({
          data: {
            formId: form.id,
            version: (latest?.version ?? 0) + 1,
            definition: definition as Prisma.InputJsonValue,
          },
        });
      } else {
        draft = await tx.formVersion.update({
          where: { id: draft.id },
          data: {
            definition: definition as Prisma.InputJsonValue,
          },
        });
      }

      await tx.form.update({
        where: { id: form.id },
        data: {
          name: definition.title,
          description: definition.description || null,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_DRAFT_SAVED",
          entityType: "Form",
          entityId: form.id,
          metadata: {
            version: draft.version,
            fieldCount: definition.sections.reduce(
              (total, section) => total + section.fields.length,
              0
            ),
          },
        },
      });

      return draft;
    });

    return NextResponse.json({
      message: "Draft saved successfully.",
      version: {
        id: result.id,
        version: result.version,
        definition,
        publishedAt: result.publishedAt,
        createdAt: result.createdAt,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "FORM_NOT_FOUND") {
      return NextResponse.json({ message: "Form not found." }, { status: 404 });
    }

    if (error instanceof Error && error.message === "FORM_ARCHIVED") {
      return NextResponse.json({ message: "Archived forms cannot be edited." }, { status: 409 });
    }

    console.error("Save form draft error:", error);

    return NextResponse.json(
      { message: "Unable to save the form draft." },
      { status: 500 }
    );
  }
}


export async function POST(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, formId } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can publish forms." },
        { status: 403 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const form = await tx.form.findFirst({
        where: {
          id: formId,
          organizationId: access.organizationId,
        },
        select: {
          id: true,
          name: true,
          status: true,
        },
      });

      if (!form) throw new Error("FORM_NOT_FOUND");
      if (form.status === "ARCHIVED") throw new Error("FORM_ARCHIVED");

      const draft = await tx.formVersion.findFirst({
        where: {
          formId: form.id,
          publishedAt: null,
        },
        orderBy: {
          version: "desc",
        },
      });

      if (!draft) throw new Error("FORM_DRAFT_NOT_FOUND");

      const validation = validateDefinition(draft.definition);

      if (!validation.valid) {
        throw new Error("FORM_DEFINITION_INVALID");
      }

      const publishedAt = new Date();

      const publishResult = await tx.formVersion.updateMany({
        where: {
          id: draft.id,
          formId: form.id,
          publishedAt: null,
        },
        data: {
          publishedAt,
        },
      });

      if (publishResult.count !== 1) {
        throw new Error("FORM_VERSION_ALREADY_PUBLISHED");
      }

      await tx.form.update({
        where: {
          id: form.id,
        },
        data: {
          status: "PUBLISHED",
          name: validation.definition.title,
          description: validation.definition.description || null,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_PUBLISHED",
          entityType: "Form",
          entityId: form.id,
          metadata: {
            version: draft.version,
            fieldCount: validation.definition.sections.reduce(
              (total, section) => total + section.fields.length,
              0
            ),
          },
        },
      });

      return {
        id: draft.id,
        version: draft.version,
        definition: validation.definition,
        publishedAt,
      };
    });

    return NextResponse.json({
      message: "Form published successfully.",
      version: result,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "FORM_NOT_FOUND") {
      return NextResponse.json(
        { message: "Form not found." },
        { status: 404 }
      );
    }

    if (error instanceof Error && error.message === "FORM_ARCHIVED") {
      return NextResponse.json(
        { message: "Archived forms cannot be published." },
        { status: 409 }
      );
    }

    if (error instanceof Error && error.message === "FORM_DRAFT_NOT_FOUND") {
      return NextResponse.json(
        { message: "Save a draft before publishing this form." },
        { status: 409 }
      );
    }

    if (error instanceof Error && error.message === "FORM_DEFINITION_INVALID") {
      return NextResponse.json(
        { message: "The form definition is invalid and cannot be published." },
        { status: 400 }
      );
    }

    if (error instanceof Error && error.message === "FORM_VERSION_ALREADY_PUBLISHED") {
      return NextResponse.json(
        { message: "This version has already been published. Reload the editor." },
        { status: 409 }
      );
    }

    console.error("Publish form error:", error);

    return NextResponse.json(
      { message: "Unable to publish this form." },
      { status: 500 }
    );
  }
}
