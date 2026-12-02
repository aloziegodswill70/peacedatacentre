import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";

type RouteContext = {
  params: Promise<{ slug: string; clientId: string }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

async function getOrganizationAccess(slug: string) {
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

  return {
    user,
    organizationId: membership.organization.id,
    role: membership.role,
  };
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!MANAGER_ROLES.includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can update client profiles." },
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
        { message: "Invalid client details." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;

    const existingClient = await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId: access.organizationId,
      },
      select: {
        id: true,
        clientReference: true,
        firstName: true,
        lastName: true,
        dateOfBirth: true,
        email: true,
        phone: true,
        status: true,
      },
    });

    if (!existingClient) {
      return NextResponse.json(
        { message: "Client profile not found." },
        { status: 404 },
      );
    }

    const updateData: {
      firstName?: string;
      lastName?: string;
      dateOfBirth?: Date | null;
      email?: string | null;
      phone?: string | null;
      status?: "ACTIVE" | "INACTIVE" | "ARCHIVED";
    } = {};

    const metadata: { [key: string]: Prisma.InputJsonValue | null } = {};

    if ("firstName" in input) {
      if (typeof input.firstName !== "string") {
        return NextResponse.json(
          { message: "First name must be text." },
          { status: 400 },
        );
      }

      const value = input.firstName.trim();

      if (!value || value.length > 80) {
        return NextResponse.json(
          { message: "First name is required and must not exceed 80 characters." },
          { status: 400 },
        );
      }

      if (value !== existingClient.firstName) {
        updateData.firstName = value;
        metadata.firstName = {
          from: existingClient.firstName,
          to: value,
        };
      }
    }

    if ("lastName" in input) {
      if (typeof input.lastName !== "string") {
        return NextResponse.json(
          { message: "Last name must be text." },
          { status: 400 },
        );
      }

      const value = input.lastName.trim();

      if (!value || value.length > 80) {
        return NextResponse.json(
          { message: "Last name is required and must not exceed 80 characters." },
          { status: 400 },
        );
      }

      if (value !== existingClient.lastName) {
        updateData.lastName = value;
        metadata.lastName = {
          from: existingClient.lastName,
          to: value,
        };
      }
    }

    if ("email" in input) {
      if (
        input.email !== null &&
        typeof input.email !== "string"
      ) {
        return NextResponse.json(
          { message: "Email address must be text." },
          { status: 400 },
        );
      }

      const value =
        typeof input.email === "string"
          ? input.email.trim().toLowerCase()
          : "";

      if (value.length > 254) {
        return NextResponse.json(
          { message: "Email address is too long." },
          { status: 400 },
        );
      }

      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return NextResponse.json(
          { message: "Enter a valid email address." },
          { status: 400 },
        );
      }

      const normalized = value || null;

      if (normalized !== existingClient.email) {
        updateData.email = normalized;
        metadata.email = {
          from: existingClient.email,
          to: normalized,
        };
      }
    }

    if ("phone" in input) {
      if (
        input.phone !== null &&
        typeof input.phone !== "string"
      ) {
        return NextResponse.json(
          { message: "Phone number must be text." },
          { status: 400 },
        );
      }

      const value =
        typeof input.phone === "string"
          ? input.phone.trim()
          : "";

      if (value.length > 30) {
        return NextResponse.json(
          { message: "Phone number must not exceed 30 characters." },
          { status: 400 },
        );
      }

      const normalized = value || null;

      if (normalized !== existingClient.phone) {
        updateData.phone = normalized;
        metadata.phone = {
          from: existingClient.phone,
          to: normalized,
        };
      }
    }

    if ("dateOfBirth" in input) {
      if (
        input.dateOfBirth !== null &&
        typeof input.dateOfBirth !== "string"
      ) {
        return NextResponse.json(
          { message: "Date of birth must be a date string or null." },
          { status: 400 },
        );
      }

      const value =
        typeof input.dateOfBirth === "string"
          ? input.dateOfBirth.trim()
          : "";

      let parsedDate: Date | null = null;

      if (value) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return NextResponse.json(
            { message: "Date of birth must use YYYY-MM-DD format." },
            { status: 400 },
          );
        }

        parsedDate = new Date(`${value}T00:00:00.000Z`);

        if (
          Number.isNaN(parsedDate.getTime()) ||
          parsedDate.toISOString().slice(0, 10) !== value
        ) {
          return NextResponse.json(
            { message: "Enter a valid date of birth." },
            { status: 400 },
          );
        }

        if (parsedDate > new Date()) {
          return NextResponse.json(
            { message: "Date of birth cannot be in the future." },
            { status: 400 },
          );
        }
      }

      const oldDate = existingClient.dateOfBirth?.toISOString() ?? null;
      const newDate = parsedDate?.toISOString() ?? null;

      if (oldDate !== newDate) {
        updateData.dateOfBirth = parsedDate;
        metadata.dateOfBirth = {
          from: oldDate,
          to: newDate,
        };
      }
    }

    if ("status" in input) {
      if (
        typeof input.status !== "string" ||
        !["ACTIVE", "INACTIVE", "ARCHIVED"].includes(input.status)
      ) {
        return NextResponse.json(
          { message: "Invalid client status." },
          { status: 400 },
        );
      }

      const newStatus = input.status as
        | "ACTIVE"
        | "INACTIVE"
        | "ARCHIVED";

      if (newStatus !== existingClient.status) {
        updateData.status = newStatus;
        metadata.status = {
          from: existingClient.status,
          to: newStatus,
        };
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { message: "No changes were provided." },
        { status: 400 },
      );
    }

    const action =
      updateData.status === "ARCHIVED"
        ? "CLIENT_ARCHIVED"
        : existingClient.status === "ARCHIVED" &&
            updateData.status
          ? "CLIENT_RESTORED"
          : "CLIENT_UPDATED";

    const updatedClient = await prisma.$transaction(async (tx) => {
      const client = await tx.client.update({
        where: {
          id: existingClient.id,
        },
        data: updateData,
        select: {
          id: true,
          clientReference: true,
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          email: true,
          phone: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action,
          entityType: "Client",
          entityId: client.id,
          metadata,
        },
      });

      return client;
    });

    return NextResponse.json({
      message:
        action === "CLIENT_ARCHIVED"
          ? "Client profile archived successfully."
          : action === "CLIENT_RESTORED"
            ? "Client profile restored successfully."
            : "Client profile updated successfully.",
      client: updatedClient,
    });
  } catch (error) {
    console.error("Update organization client error:", error);

    return NextResponse.json(
      { message: "Unable to update client profile." },
      { status: 500 },
    );
  }
}


