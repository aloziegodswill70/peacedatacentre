import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function makeSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const organizationName =
      typeof body.organizationName === "string"
        ? body.organizationName.trim()
        : "";

    const contactName =
      typeof body.contactName === "string"
        ? body.contactName.trim()
        : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (
      organizationName.length < 2 ||
      organizationName.length > 150 ||
      contactName.length < 2 ||
      contactName.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      phone.length > 40 ||
      message.length > 2000
    ) {
      return NextResponse.json(
        { error: "Please provide valid organization and contact details." },
        { status: 400 },
      );
    }

    const proposedSlug = makeSlug(organizationName);

    if (!proposedSlug) {
      return NextResponse.json(
        { error: "Please provide a valid organization name." },
        { status: 400 },
      );
    }

    const [existingOrganization, existingApplication] = await Promise.all([
      prisma.organization.findUnique({
        where: { slug: proposedSlug },
        select: { id: true },
      }),
      prisma.organizationRegistration.findFirst({
        where: {
          OR: [
            { proposedSlug },
            { email },
          ],
          status: "PENDING",
        },
        select: { id: true },
      }),
    ]);

    if (existingOrganization || existingApplication) {
      return NextResponse.json(
        {
          error:
            "An organization with these details already exists or has a pending application.",
        },
        { status: 409 },
      );
    }

    const application = await prisma.organizationRegistration.create({
      data: {
        organizationName,
        proposedSlug,
        contactName,
        email,
        phone: phone || null,
        message: message || null,
        status: "PENDING",
      },
      select: {
        id: true,
        organizationName: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Your organization application has been submitted for review.",
        application,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to submit your application. Please try again." },
      { status: 500 },
    );
  }
}
