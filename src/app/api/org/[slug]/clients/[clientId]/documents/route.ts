import { createHash, randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2BucketName, r2Client } from "@/lib/storage/r2";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string; clientId: string }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_DISPLAY_NAME_LENGTH = 120;

const ALLOWED_TYPES = {
  "application/pdf": {
    extension: "pdf",
    check: (buffer: Buffer) =>
      buffer.subarray(0, 5).toString("ascii") === "%PDF-",
  },
  "image/jpeg": {
    extension: "jpg",
    check: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    check: (buffer: Buffer) =>
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      ),
  },
  "image/webp": {
    extension: "webp",
    check: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP",
  },
} as const;

async function getClientAccess(slug: string, clientId: string) {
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
    select: {
      id: true,
      clientReference: true,
    },
  });

  if (!client) {
    return {
      error: NextResponse.json(
        { message: "Client not found or you do not have access." },
        { status: 404 }
      ),
    };
  }

  return {
    user,
    membership,
    organizationId: membership.organization.id,
    isManager,
    client,
  };
}

function jsonSafeDocument<T extends { sizeBytes: bigint }>(document: T) {
  return {
    ...document,
    sizeBytes: document.sizeBytes.toString(),
  };
}

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    const documents = await prisma.document.findMany({
      where: {
        organizationId: access.organizationId,
        clientId: access.client.id,
        ...(!access.isManager
          ? {
              OR: [
                { formSubmissionId: null },
                {
                  formSubmission: {
                    is: {
                      OR: [
                        { status: { not: "DRAFT" } },
                        { submittedById: access.user.id },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        displayName: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        formSubmissionId: true,
        createdAt: true,
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        uploadedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        formSubmission: {
          select: {
            id: true,
            status: true,
            form: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      documents: documents.map(jsonSafeDocument),
    });
  } catch (error) {
    console.error("Load client documents error:", error);

    return NextResponse.json(
      { message: "Unable to load client documents." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  let uploadedStorageKey: string | null = null;

  try {
    const { slug, clientId } = await context.params;
    const access = await getClientAccess(slug, clientId);

    if ("error" in access) return access.error;

    const contentLength = Number(request.headers.get("content-length") || 0);

    if (contentLength > MAX_FILE_SIZE + 1024 * 1024) {
      return NextResponse.json(
        { message: "Upload exceeds the 10 MB file limit." },
        { status: 413 }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");
    const displayNameValue = formData.get("displayName");
    const submissionIdValue = formData.get("submissionId");
    const categoryIdValue = formData.get("categoryId");

    if (
      categoryIdValue !== null &&
      (typeof categoryIdValue !== "string" || !categoryIdValue.trim())
    ) {
      return NextResponse.json(
        { message: "Invalid document category." },
        { status: 400 }
      );
    }

    const categoryId =
      typeof categoryIdValue === "string" ? categoryIdValue.trim() || null : null;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "Select a document to upload." },
        { status: 400 }
      );
    }

    if (
      typeof displayNameValue !== "string" ||
      !displayNameValue.trim() ||
      displayNameValue.trim().length > MAX_DISPLAY_NAME_LENGTH
    ) {
      return NextResponse.json(
        { message: "Enter a document name of up to 120 characters." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { message: "Files must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const fileType =
      ALLOWED_TYPES[file.type as keyof typeof ALLOWED_TYPES];

    if (!fileType) {
      return NextResponse.json(
        { message: "Only PDF, JPEG, PNG and WEBP files are accepted." },
        { status: 415 }
      );
    }

    let submissionId: string | null = null;

    if (submissionIdValue !== null && submissionIdValue !== "") {
      if (
        typeof submissionIdValue !== "string" ||
        !submissionIdValue.trim()
      ) {
        return NextResponse.json(
          { message: "Invalid form submission reference." },
          { status: 400 }
        );
      }

      submissionId = submissionIdValue.trim();

      const submission = await prisma.formSubmission.findFirst({
        where: {
          id: submissionId,
          organizationId: access.organizationId,
          clientId: access.client.id,
          ...(access.isManager
            ? {}
            : {
                status: "DRAFT",
                submittedById: access.user.id,
              }),
        },
        select: {
          id: true,
        },
      });

      if (!submission) {
        return NextResponse.json(
          { message: "Form submission not found or you do not have access." },
          { status: 404 }
        );
      }
    }

    if (categoryId) {
      const category = await prisma.documentCategory.findFirst({
        where: {
          id: categoryId,
          organizationId: access.organizationId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!category) {
        return NextResponse.json(
          { message: "The selected category is unavailable." },
          { status: 400 }
        );
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    if (buffer.length !== file.size) {
      return NextResponse.json(
        { message: "The uploaded file could not be read correctly." },
        { status: 400 }
      );
    }

    if (!fileType.check(buffer)) {
      return NextResponse.json(
        { message: "The file contents do not match the selected file type." },
        { status: 415 }
      );
    }

    const originalName =
      file.name.replace(/[\\/\x00-\x1f\x7f]/g, "_").trim().slice(0, 255) ||
      `document.${fileType.extension}`;

    const storageKey = [
      access.organizationId,
      access.client.id,
      `${randomUUID()}.${fileType.extension}`,
    ].join("/");

    const checksum = createHash("sha256")
      .update(buffer)
      .digest("hex");

    await r2Client.send(
      new PutObjectCommand({
        Bucket: r2BucketName,
        Key: storageKey,
        Body: buffer,
        ContentType: file.type,
        ContentLength: buffer.length,
        Metadata: {
          checksum,
        },
      })
    );

    uploadedStorageKey = storageKey;

    const document = await prisma.$transaction(async (tx) => {
      const created = await tx.document.create({
        data: {
          organizationId: access.organizationId,
          clientId: access.client.id,
          uploadedById: access.user.id,
          originalName,
          displayName: displayNameValue.trim(),
          storageKey,
          mimeType: file.type,
          sizeBytes: BigInt(buffer.length),
          checksum,
          formSubmissionId: submissionId,
          categoryId,
        },
        select: {
          id: true,
          displayName: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          formSubmissionId: true,
          createdAt: true,
          category: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: access.organizationId,
          userId: access.user.id,
          action: "CLIENT_DOCUMENT_UPLOADED",
          entityType: "Document",
          entityId: created.id,
          metadata: {
            clientId: access.client.id,
            clientReference: access.client.clientReference,
            displayName: displayNameValue.trim(),
            originalName,
            mimeType: file.type,
            sizeBytes: buffer.length,
            formSubmissionId: submissionId,
            categoryId,
          },
        },
      });

      return created;
    });

    uploadedStorageKey = null;

    return NextResponse.json(
      {
        message: "Document uploaded successfully.",
        document: jsonSafeDocument(document),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Upload client document error:", error);

    if (uploadedStorageKey) {
      try {
        await r2Client.send(
          new DeleteObjectCommand({
            Bucket: r2BucketName,
            Key: uploadedStorageKey,
          })
        );
      } catch (cleanupError) {
        console.error("R2 upload cleanup failed:", cleanupError);
      }
    }

    return NextResponse.json(
      { message: "Unable to upload the document." },
      { status: 500 }
    );
  }
}

