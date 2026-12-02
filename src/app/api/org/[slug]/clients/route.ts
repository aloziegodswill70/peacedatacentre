import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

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
    membershipId: membership.id,
    role: membership.role,
  };
}

export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    const searchParams = request.nextUrl.searchParams;

    const search = (searchParams.get("q") ?? "").trim();
    const status = searchParams.get("status") ?? "";
    const pageValue = Number(searchParams.get("page") ?? "1");

    if (search.length > 100) {
      return NextResponse.json(
        { message: "Search must not exceed 100 characters." },
        { status: 400 },
      );
    }

    if (
      status &&
      !["ACTIVE", "INACTIVE", "ARCHIVED"].includes(status)
    ) {
      return NextResponse.json(
        { message: "Invalid client status." },
        { status: 400 },
      );
    }

    const page =
      Number.isSafeInteger(pageValue) && pageValue > 0
        ? pageValue
        : 1;

    const pageSize = 50;
    const skip = (page - 1) * pageSize;

    if (!Number.isSafeInteger(skip)) {
      return NextResponse.json(
        { message: "Invalid page number." },
        { status: 400 },
      );
    }

    const isManager = ["OWNER", "ADMIN", "MANAGER"].includes(access.role);

    const where = {
      organizationId: access.organizationId,

      ...(!isManager
        ? {
            assignments: {
              some: {
                organizationId: access.organizationId,
                membershipId: access.membershipId,
              },
            },
          }
        : {}),

      ...(status
        ? {
            status: status as "ACTIVE" | "INACTIVE" | "ARCHIVED",
          }
        : {}),

      ...(search
        ? {
            OR: [
              { clientReference: { contains: search, mode: "insensitive" as const } },
              { firstName: { contains: search, mode: "insensitive" as const } },
              { lastName: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
              { phone: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: [
          { lastName: "asc" },
          { firstName: "asc" },
        ],
        skip,
        take: pageSize,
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
          _count: {
            select: {
              submissions: true,
              documents: true,
            },
          },
        },
      }),

      prisma.client.count({ where }),
    ]);

    return NextResponse.json({
      clients,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("List organization clients error:", error);

    return NextResponse.json(
      { message: "Unable to load clients." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { slug } = await context.params;
    const access = await getOrganizationAccess(slug);

    if ("error" in access) return access.error;

    if (!["OWNER", "ADMIN", "MANAGER"].includes(access.role)) {
      return NextResponse.json(
        { message: "Only organization managers can create client profiles." },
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

    const data = body as Record<string, unknown>;


    const firstName =
      typeof data.firstName === "string"
        ? data.firstName.trim()
        : "";

    const lastName =
      typeof data.lastName === "string"
        ? data.lastName.trim()
        : "";

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const phone =
      typeof data.phone === "string"
        ? data.phone.trim()
        : "";

    const dateOfBirth =
      typeof data.dateOfBirth === "string"
        ? data.dateOfBirth.trim()
        : "";


    if (
      firstName.length < 1 ||
      firstName.length > 80 ||
      lastName.length < 1 ||
      lastName.length > 80
    ) {
      return NextResponse.json(
        { message: "First name and last name are required and must not exceed 80 characters." },
        { status: 400 },
      );
    }

    if (email.length > 254) {
      return NextResponse.json(
        { message: "Email address is too long." },
        { status: 400 },
      );
    }

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { message: "Enter a valid email address." },
        { status: 400 },
      );
    }

    if (phone.length > 30) {
      return NextResponse.json(
        { message: "Phone number must not exceed 30 characters." },
        { status: 400 },
      );
    }

    let parsedDateOfBirth: Date | null = null;

    if (dateOfBirth) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
        return NextResponse.json(
          { message: "Date of birth must use YYYY-MM-DD format." },
          { status: 400 },
        );
      }

      const parsedDate = new Date(`${dateOfBirth}T00:00:00.000Z`);

      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== dateOfBirth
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

      parsedDateOfBirth = parsedDate;
    }

    const result = await prisma.$transaction(async (tx) => {
      const organizationSequence = await tx.organization.update({
        where: {
          id: access.organizationId,
        },
        data: {
          lastClientNumber: {
            increment: 1,
          },
        },
        select: {
          code: true,
          lastClientNumber: true,
        },
      });

      const clientReference = `${organizationSequence.code}-${String(
        organizationSequence.lastClientNumber,
      ).padStart(4, "0")}`;

      const client = await tx.client.create({
        data: {
          organizationId: access.organizationId,
          clientReference,
          firstName,
          lastName,
          dateOfBirth: parsedDateOfBirth,
          email: email || null,
          phone: phone || null,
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
          createdAt: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "CLIENT_CREATED",
          entityType: "Client",
          entityId: client.id,
          metadata: {
            clientReference: client.clientReference,
            firstName: client.firstName,
            lastName: client.lastName,
          },
        },
      });

      return client;
    });

    return NextResponse.json(
      {
        message: "Client registered successfully.",
        client: result,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "A client with this reference already exists in this organization." },
        { status: 409 },
      );
    }

    console.error("Register organization client error:", error);

    return NextResponse.json(
      { message: "Unable to register client." },
      { status: 500 },
    );
  }
}


