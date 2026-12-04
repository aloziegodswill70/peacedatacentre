import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSession,
  getCurrentUser,
  hashPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function response(
  data: Record<string, unknown>,
  status = 200,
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

    const [existingUser, currentUser] = await Promise.all([
      prisma.user.findUnique({
        where: { email: invitation.email },
        select: { id: true },
      }),
      getCurrentUser(),
    ]);

    return response({
      valid: true,
      email: invitation.email,
      organizationName: invitation.organization.name,
      expiresAt: invitation.expiresAt.toISOString(),
      accountExists: Boolean(existingUser),
      signedInEmail: currentUser?.email ?? null,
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
    const token =
      typeof payload.token === "string" ? payload.token.trim() : "";
    const name =
      typeof payload.name === "string" ? payload.name.trim() : "";
    const password =
      typeof payload.password === "string" ? payload.password : "";

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return response({ error: "This invitation link is invalid." }, 400);
    }

    const currentUser = await getCurrentUser();

    if (!currentUser) {
      if (name.length < 2 || name.length > 120) {
        return response(
          { error: "Your name must contain 2–120 characters." },
          400,
        );
      }

      if (password.length < 12 || password.length > 128) {
        return response(
          { error: "Your password must contain 12–128 characters." },
          400,
        );
      }
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const passwordHash = currentUser ? null : await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: {
          tokenHash,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
          organization: {
            status: "ACTIVE",
          },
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

      let userId: string;
      let createdAccount = false;

      if (currentUser) {
        if (
          currentUser.email.trim().toLowerCase() !==
          invitation.email.trim().toLowerCase()
        ) {
          throw new Error("INVITATION_EMAIL_MISMATCH");
        }

        const existingMembership = await tx.membership.findFirst({
          where: {
            userId: currentUser.id,
            organizationId: invitation.organizationId,
          },
          select: { id: true },
        });

        if (existingMembership) {
          throw new Error("ALREADY_ORGANIZATION_MEMBER");
        }

        userId = currentUser.id;
      } else {
        const existingUser = await tx.user.findUnique({
          where: { email: invitation.email },
          select: { id: true },
        });

        if (existingUser) {
          throw new Error("ACCOUNT_ALREADY_EXISTS");
        }

        const user = await tx.user.create({
          data: {
            name,
            email: invitation.email,
            passwordHash: passwordHash!,
          },
          select: { id: true },
        });

        userId = user.id;
        createdAccount = true;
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

      await tx.membership.create({
        data: {
          userId,
          organizationId: invitation.organizationId,
          role: invitation.role,
          status: "ACTIVE",
        },
      });

      return { userId, createdAccount };
    });

    if (result.createdAccount) {
      await createSession(result.userId);
    }

    return response({
      success: true,
      message: result.createdAccount
        ? "Your account has been created and you have joined the organization."
        : "You have successfully joined the organization.",
      redirectTo: "/organizations",
    }, result.createdAccount ? 201 : 200);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INVITATION_INVALID") {
        return response({
          error: "This invitation is invalid, expired, or has already been used.",
        }, 410);
      }

      if (error.message === "INVITATION_EMAIL_MISMATCH") {
        return response({
          error: "You are signed in with a different email address. Sign in with the email that received this invitation.",
        }, 403);
      }

      if (error.message === "ALREADY_ORGANIZATION_MEMBER") {
        return response({
          error: "Your account is already a member of this organization.",
        }, 409);
      }

      if (error.message === "ACCOUNT_ALREADY_EXISTS") {
        return response({
          error: "An account already exists for this email. Please sign in to accept this invitation.",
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
