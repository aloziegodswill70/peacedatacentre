import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, verifyPassword } from "@/lib/auth";

function response(
  data: Record<string, unknown>,
  status = 200,
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return response(
      { error: "Please submit a valid request." },
      400,
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response(
      { error: "Please submit valid login details." },
      400,
    );
  }

  const payload = body as Record<string, unknown>;

  const email =
    typeof payload.email === "string"
      ? payload.email.trim().toLowerCase()
      : "";

  const password =
    typeof payload.password === "string"
      ? payload.password
      : "";

  if (!email || !password || email.length > 254 || password.length > 128) {
    return response(
      { error: "Invalid email or password." },
      400,
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        passwordHash: true,
        platformRole: true,
        memberships: {
          where: {
            status: "ACTIVE",
            organization: {
              status: "ACTIVE",
            },
          },
          select: {
            organization: {
              select: {
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!user?.passwordHash) {
      return response(
        { error: "Invalid email or password." },
        401,
      );
    }

    const passwordIsValid = await verifyPassword(
      password,
      user.passwordHash,
    );

    if (!passwordIsValid) {
      return response(
        { error: "Invalid email or password." },
        401,
      );
    }

    let redirectTo = "/pending";

    if (user.platformRole === "SUPER_ADMIN") {
      redirectTo = "/platform";
    } else if (user.memberships.length === 1) {
      redirectTo = `/org/${user.memberships[0].organization.slug}`;
    } else if (user.memberships.length > 1) {
      redirectTo = "/organizations";
    }

    await createSession(user.id);

    return response({
      success: true,
      message: "Login successful.",
      redirectTo,
    });
  } catch {
    return response(
      { error: "Unable to complete login. Please try again." },
      500,
    );
  }
}
