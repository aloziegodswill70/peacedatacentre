import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{
    slug: string;
    clientId: string;
    submissionId: string;
  }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

type FormField = {
  id: string;
  label: string;
  required: boolean;
  type: string;
  options: string[];
  columns?: { id: string; label: string }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEmptyAnswer(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function getFields(definition: unknown): FormField[] {
  if (!isRecord(definition) || !Array.isArray(definition.sections)) {
    return [];
  }

  const fields: FormField[] = [];

  for (const section of definition.sections) {
    if (!isRecord(section) || !Array.isArray(section.fields)) continue;

    for (const field of section.fields) {
      if (
        isRecord(field) &&
        typeof field.id === "string" &&
        typeof field.label === "string"
      ) {
        fields.push({
          id: field.id,
          label: field.label,
          required: field.required === true,
          type: typeof field.type === "string" ? field.type : "text",
          options: Array.isArray(field.options)
            ? field.options.filter(
                (option): option is string => typeof option === "string",
              )
            : [],
          columns: Array.isArray(field.columns)
            ? field.columns.filter(
                (column): column is { id: string; label: string } =>
                  isRecord(column) &&
                  typeof column.id === "string" &&
                  typeof column.label === "string",
              )
            : [],
        });
      }
    }
  }

  return fields;
}

function validateAnswers(
  definition: unknown,
  data: unknown,
  requireAll: boolean,
): string | null {
  if (!isRecord(data)) {
    return "Form answers must be a valid object.";
  }

  if (JSON.stringify(data).length > 500_000) {
    return "Form answers are too large.";
  }

  const fields = getFields(definition);

  if (fields.length === 0) {
    return "This form version has no valid questions.";
  }

  const fieldsById = new Map(fields.map((field) => [field.id, field]));

  for (const key of Object.keys(data)) {
    if (!fieldsById.has(key)) {
      return "The submitted answers contain an unknown form field.";
    }
  }

  for (const [key, value] of Object.entries(data)) {
    const field = fieldsById.get(key);

    if (!field) {
      return "The submitted answers contain an unknown form field.";
    }

    if (
      value === null ||
      value === undefined ||
      (typeof value === "string" && value.trim() === "") ||
      (Array.isArray(value) && value.length === 0)
    ) {
      continue;
    }

    switch (field.type) {
      case "text":
      case "textarea":
      case "date":
      case "email":
      case "phone":
      case "signature":
        if (typeof value !== "string") {
          return `Invalid answer format for "${field.label}".`;
        }
        break;

      case "number":
      case "currency":
        if (
          !(
            (typeof value === "number" && Number.isFinite(value)) ||
            (typeof value === "string" &&
              value.trim() !== "" &&
              Number.isFinite(Number(value)))
          )
        ) {
          return `Please enter a valid number for "${field.label}".`;
        }
        break;

      case "checkbox":
        if (typeof value !== "boolean") {
          return `Please provide a valid checkbox answer for "${field.label}".`;
        }
        break;

      case "yes_no":
        if (value !== "Yes" && value !== "No") {
          return `Please select Yes or No for "${field.label}".`;
        }
        break;

      case "select":
        if (typeof value !== "string") {
          return `Please select a valid option for "${field.label}".`;
        }

        if (field.options.length > 0 && !field.options.includes(value)) {
          return `The selected option for "${field.label}" is not valid.`;
        }
        break;

      case "multiselect":
        if (
          !Array.isArray(value) ||
          !value.every((item) => typeof item === "string")
        ) {
          return `Please select valid options for "${field.label}".`;
        }

        if (
          field.options.length > 0 &&
          value.some((item) => !field.options.includes(item))
        ) {
          return `One or more selected options for "${field.label}" are not valid.`;
        }
        break;

      case "table": {
        const columns = field.columns ?? [];

        if (columns.length === 0 || columns.length > 8) {
          return `The table configuration for "${field.label}" is invalid.`;
        }

        if (!Array.isArray(value) || value.length > 100) {
          return `Please provide a valid table for "${field.label}" with no more than 100 rows.`;
        }

        const allowedColumnIds = new Set(
          columns.map((column) => column.id),
        );

        for (const row of value) {
          if (!isRecord(row)) {
            return `Invalid table row for "${field.label}".`;
          }

          for (const [columnId, cellValue] of Object.entries(row)) {
            if (!allowedColumnIds.has(columnId)) {
              return `The table for "${field.label}" contains an unknown column.`;
            }

            if (
              typeof cellValue !== "string" ||
              cellValue.length > 2_000
            ) {
              return `Invalid table cell value for "${field.label}".`;
            }
          }
        }

        break;
      }

      default:
        return `Unsupported field type for "${field.label}".`;
    }
  }

  if (requireAll) {
    const missing = fields.filter((field) => {
      const answer = data[field.id];

      if (!field.required) return false;

      if (field.type === "checkbox") {
        return answer !== true;
      }

      if (field.type === "table") {
        return (
          !Array.isArray(answer) ||
          !answer.some(
            (row) =>
              isRecord(row) &&
              (field.columns ?? []).some(
                (column) =>
                  typeof row[column.id] === "string" &&
                  (row[column.id] as string).trim() !== "",
              ),
          )
        );
      }

      return isEmptyAnswer(answer);
    });

    if (missing.length > 0) {
      return `Please complete the required question(s): ${missing
        .map((field) => field.label)
        .join(", ")}.`;
    }
  }

  return null;
}
async function getSubmissionAccess(
  slug: string,
  clientId: string,
  submissionId: string,
) {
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

  const organizationId = membership.organization.id;
  const isManager = MANAGER_ROLES.includes(membership.role);

  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId,
      ...(!isManager
        ? {
            assignments: {
              some: {
                organizationId,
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

  const submission = await prisma.formSubmission.findFirst({
    where: {
      id: submissionId,
      organizationId,
      clientId: client.id,

    },
    select: {
      id: true,
      organizationId: true,
      clientId: true,
      formId: true,
      formVersionId: true,
      submittedById: true,
      status: true,
      data: true,
      submittedAt: true,
      reviewedAt: true,
      createdAt: true,
      updatedAt: true,
      form: {
        select: {
          id: true,
          name: true,
          description: true,
        },
      },
      formVersion: {
        select: {
          id: true,
          version: true,
          definition: true,
          publishedAt: true,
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
  });

  if (!submission) {
    return {
      error: NextResponse.json(
        { message: "Submission not found or you do not have permission." },
        { status: 404 },
      ),
    };
  }

  return {
    user,
    organizationId,
    isManager,
    client,
    submission,
  };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId, submissionId } = await context.params;

    const access = await getSubmissionAccess(
      slug,
      clientId,
      submissionId,
    );

    if ("error" in access) return access.error;

    return NextResponse.json({
      client: access.client,
      submission: access.submission,
      definition: access.submission.formVersion.definition,
      canEdit:
        access.isManager ||
        access.submission.submittedById === access.user.id,
    });
  } catch (error) {
    console.error("Load form submission error:", error);

    return NextResponse.json(
      { message: "Unable to load this form submission." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId, submissionId } = await context.params;

    const access = await getSubmissionAccess(
      slug,
      clientId,
      submissionId,
    );

    if ("error" in access) return access.error;

    if (access.submission.status !== "DRAFT") {
      return NextResponse.json(
        { message: "Only draft submissions can be edited." },
        { status: 409 },
      );
    }

    if (
      !access.isManager &&
      access.submission.submittedById !== access.user.id
    ) {
      return NextResponse.json(
        { message: "You can only edit your own draft submissions." },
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

    if (!isRecord(body) || !("data" in body)) {
      return NextResponse.json(
        { message: "Form answers are required." },
        { status: 400 },
      );
    }

    const validationError = validateAnswers(
      access.submission.formVersion.definition,
      body.data,
      false,
    );

    if (validationError) {
      return NextResponse.json(
        { message: validationError },
        { status: 400 },
      );
    }

    const saved = await prisma.$transaction(async (tx) => {
      const updated = await tx.formSubmission.updateMany({
        where: {
          id: submissionId,
          organizationId: access.organizationId,
          clientId: access.client.id,
          status: "DRAFT",
          ...(access.isManager
            ? {}
            : { submittedById: access.user.id }),
        },
        data: {
          data: body.data as Prisma.InputJsonValue,
        },
      });

      if (updated.count !== 1) {
        throw new Error("DRAFT_UPDATE_CONFLICT");
      }

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_SUBMISSION_DRAFT_SAVED",
          entityType: "Client",
          entityId: access.client.id,
          metadata: {
            submissionId,
            formId: access.submission.formId,
            formName: access.submission.form.name,
            version: access.submission.formVersion.version,
          },
        },
      });

      return tx.formSubmission.findUniqueOrThrow({
        where: { id: submissionId },
        select: {
          id: true,
          status: true,
          data: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    });

    return NextResponse.json({
      message: "Draft saved successfully.",
      submission: saved,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "DRAFT_UPDATE_CONFLICT") {
      return NextResponse.json(
        { message: "This draft has changed or is no longer editable. Refresh and try again." },
        { status: 409 },
      );
    }

    console.error("Save form submission draft error:", error);

    return NextResponse.json(
      { message: "Unable to save this form draft." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId, submissionId } = await context.params;

    const access = await getSubmissionAccess(
      slug,
      clientId,
      submissionId,
    );

    if ("error" in access) return access.error;

    if (access.submission.status !== "DRAFT") {
      return NextResponse.json(
        { message: "This form has already been submitted or reviewed." },
        { status: 409 },
      );
    }

    if (
      !access.isManager &&
      access.submission.submittedById !== access.user.id
    ) {
      return NextResponse.json(
        { message: "You can only submit your own draft submissions." },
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

    if (!isRecord(body) || !("data" in body)) {
      return NextResponse.json(
        { message: "Form answers are required before submission." },
        { status: 400 },
      );
    }

    const validationError = validateAnswers(
      access.submission.formVersion.definition,
      body.data,
      true,
    );

    if (validationError) {
      return NextResponse.json(
        { message: validationError },
        { status: 400 },
      );
    }

    const submitted = await prisma.$transaction(async (tx) => {
      const updated = await tx.formSubmission.updateMany({
        where: {
          id: submissionId,
          organizationId: access.organizationId,
          clientId: access.client.id,
          status: "DRAFT",
          ...(access.isManager
            ? {}
            : { submittedById: access.user.id }),
        },
        data: {
          data: body.data as Prisma.InputJsonValue,
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        throw new Error("SUBMISSION_CONFLICT");
      }

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "FORM_SUBMISSION_PUBLISHED",
          entityType: "Client",
          entityId: access.client.id,
          metadata: {
            submissionId,
            formId: access.submission.formId,
            formName: access.submission.form.name,
            version: access.submission.formVersion.version,
          },
        },
      });

      return tx.formSubmission.findUniqueOrThrow({
        where: { id: submissionId },
        select: {
          id: true,
          status: true,
          submittedAt: true,
          updatedAt: true,
        },
      });
    });

    return NextResponse.json({
      message: "Client form submitted successfully.",
      submission: submitted,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SUBMISSION_CONFLICT") {
      return NextResponse.json(
        { message: "This form has already been submitted. Refresh the page to see its current status." },
        { status: 409 },
      );
    }

    console.error("Submit client form error:", error);

    return NextResponse.json(
      { message: "Unable to submit this client form." },
      { status: 500 },
    );
  }
}

