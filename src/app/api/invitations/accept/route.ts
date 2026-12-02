import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hashPassword, createSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function response(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const token = url.searchParams.get("token")?.trim() ?? "";

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return response({ error: "This invitation link is invalid." }, 400);
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const invitation = await prisma.organizationInvitation.findFirst({
      where: {
        tokenHash,
        acceptedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        email: true,
        expiresAt: true,
        organization: {
          select: {
            name: true,
            status: true,
          },
        },
      },
    });

    if (!invitation || invitation.organization.status !== "ACTIVE") {
      return response({
        error: "This invitation is invalid, expired, or has already been used.",
      }, 410);
    }

    return response({
      valid: true,
      email: invitation.email,
      organizationName: invitation.organization.name,
      expiresAt: invitation.expiresAt.toISOString(),
    });
  } catch (error) {
    console.error("Invitation verification failed:", error);

    return response({
      error: "Unable to verify this invitation. Please try again.",
    }, 500);
  }
}
export async function POST(request: Request) {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return response({ error: "Please submit a valid request." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return response({ error: "Invalid invitation details." }, 400);
    }

    const payload = body as Record<string, unknown>;

    const token = typeof payload.token === "string" ? payload.token.trim() : "";
    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const password = typeof payload.password === "string" ? payload.password : "";

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return response({ error: "This invitation link is invalid." }, 400);
    }

    if (name.length < 2 || name.length > 120) {
      return response({ error: "Your name must contain 2–120 characters." }, 400);
    }

    if (password.length < 12 || password.length > 128) {
      return response({ error: "Your password must contain 12–128 characters." }, 400);
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const passwordHash = await hashPassword(password);

    const userId = await prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: {
          tokenHash,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: {
          id: true,
          email: true,
          role: true,
          organizationId: true,
        },
      });

      if (!invitation) {
        throw new Error("INVITATION_INVALID");
      }

      const existingUser = await tx.user.findUnique({
        where: { email: invitation.email },
        select: { id: true },
      });

      if (existingUser) {
        throw new Error("ACCOUNT_ALREADY_EXISTS");
      }

      const claimed = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          acceptedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        throw new Error("INVITATION_INVALID");
      }

      const user = await tx.user.create({
        data: {
          name,
          email: invitation.email,
          passwordHash,
        },
        select: { id: true },
      });

      await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: invitation.organizationId,
          role: invitation.role,
          status: "ACTIVE",
        },
      });

      return user.id;
    });

    await createSession(userId);

    return response({
      success: true,
      message: "Your account has been created. Welcome to PeaceDataCenter.",
      redirectTo: "/organizations",
    }, 201);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVITATION_INVALID") {
        return response({
          error: "This invitation is invalid, expired, or has already been used.",
        }, 410);
      }

      if (error.message === "ACCOUNT_ALREADY_EXISTS") {
        return response({
          error: "An account already exists for this email. Please sign in to accept an organization invitation.",
        }, 409);
      }

      if (error.message.includes("Password must")) {
        return response({ error: error.message }, 400);
      }
    }

    console.error("Invitation acceptance failed:", error);

    return response({
      error: "Unable to accept this invitation. Please try again.",
    }, 500);
  }
}