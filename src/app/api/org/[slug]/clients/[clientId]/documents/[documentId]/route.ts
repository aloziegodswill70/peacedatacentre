import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2BucketName, r2Client } from "@/lib/storage/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    slug: string;
    clientId: string;
    documentId: string;
  }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

function safeFilename(filename: string) {
  return filename
    .replace(/[\\/\x00-\x1f\x7f"]/g, "_")
    .trim()
    .slice(0, 255) || "document";
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, clientId, documentId } = await context.params;

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { message: "Authentication required." },
        { status: 401 }
      );
    }

    const membership = user.memberships.find(
      (item) => item.organization.slug === slug
    );

    if (!membership) {
      return NextResponse.json(
        { message: "You do not have access to this organization." },
        { status: 403 }
      );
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
      select: { id: true },
    });

    if (!client) {
      return NextResponse.json(
        { message: "Client not found or you do not have access." },
        { status: 404 }
      );
    }

    const download = request.nextUrl.searchParams.get("download") === "1";

    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        organizationId: membership.organization.id,
        clientId: client.id,
        ...(!isManager
          ? {
              OR: [
                { formSubmissionId: null },
                {
                  formSubmission: {
                    is: {
                      OR: [
                        { status: { not: "DRAFT" } },
                        { submittedById: user.id },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      select: {
        storageKey: true,
        originalName: true,
        mimeType: true,
      },
    });

    if (!document) {
      return NextResponse.json(
        { message: "Document not found or you do not have permission to access it." },
        { status: 404 }
      );
    }

    const filename = safeFilename(document.originalName);
    const encodedFilename = encodeURIComponent(filename);

    // Stream both previews and downloads through the authenticated server route.
    const object = await r2Client.send(
      new GetObjectCommand({
        Bucket: r2BucketName,
        Key: document.storageKey,
      })
    );

    if (!object.Body) {
      return NextResponse.json(
        { message: "Document content is unavailable." },
        { status: 404 }
      );
    }

    const disposition = download ? "attachment" : "inline";

    return new NextResponse(object.Body.transformToWebStream(), {
      status: 200,
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `${disposition}; filename="${filename}"; filename*=UTF-8''${encodedFilename}`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        ...(object.ContentLength !== undefined
          ? { "Content-Length": String(object.ContentLength) }
          : {}),
      },
    });
  } catch (error) {
    console.error("Generate document access URL error:", error);

    return NextResponse.json(
      { message: "Unable to access this document." },
      { status: 500 }
    );
  }
}





