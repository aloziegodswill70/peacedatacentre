import Link from "next/link";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

function formatSize(bytes: bigint) {
  const size = Number(bytes);

  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function fileType(mimeType: string) {
  const types: Record<string, string> = {
    "application/pdf": "PDF",
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
  };

  return types[mimeType] || mimeType;
}

export default async function DocumentsPage({ params }: PageProps) {
  const { slug } = await params;
  const { user, organization, membership } =
    await requireOrganizationContext(slug);

  const isManager = MANAGER_ROLES.includes(membership.role);
  const base = `/org/${encodeURIComponent(slug)}`;

  const documents = await prisma.document.findMany({
    where: {
      organizationId: organization.id,
      clientId: { not: null },
      ...(!isManager
        ? {
            client: {
              assignments: {
                some: {
                  organizationId: organization.id,
                  membershipId: membership.id,
                },
              },
            },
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
      id: true,
      clientId: true,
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
          name: true,
          email: true,
        },
      },
      client: {
        select: {
          firstName: true,
          lastName: true,
          clientReference: true,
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
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-700">
              {isManager ? "Management workspace" : "Staff workspace"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Documents
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              {isManager
                ? "Browse documents uploaded for clients across your organisation."
                : "Browse documents belonging to clients assigned to you."}
            </p>
          </div>

          <Link
            href={`${base}/clients`}
            className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Open clients
          </Link>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Available client documents</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {documents.length}
          </p>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-slate-900">Document library</h2>
            <p className="mt-1 text-sm text-slate-500">
              Documents are shown according to each user's access to the client.
            </p>
          </div>

          {documents.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-semibold text-slate-800">
                No documents available
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Documents uploaded to accessible client profiles and form records will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {documents.map((document) => {
                if (!document.client || !document.clientId) return null;

                const clientName =
                  `${document.client.firstName} ${document.client.lastName}`;

                const documentUrl =
                  `/api/org/${encodeURIComponent(slug)}/clients/` +
                  `${encodeURIComponent(document.clientId)}/documents/` +
                  `${encodeURIComponent(document.id)}`;

                return (
                  <div
                    key={document.id}
                    className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-bold text-blue-700">
                        {fileType(document.mimeType)}
                      </div>

                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-slate-900">
                          {document.displayName || document.originalName}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {clientName} · {document.client.clientReference}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Category: {document.category?.name || "Uncategorised"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Uploaded by{" "}
                          {document.uploadedBy.name ||
                            document.uploadedBy.email}
                          {" · "}{formatSize(document.sizeBytes)}
                          {" · "}{formatDate(document.createdAt)}
                        </p>
                        {document.formSubmission && (
                          <p className="mt-1 text-xs text-blue-700">
                            Linked to: {document.formSubmission.form.name}
                            {" · "}{document.formSubmission.status}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`${base}/clients/${encodeURIComponent(document.clientId)}`}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Client
                      </Link>
                      <a
                        href={documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        Preview
                      </a>
                      <a
                        href={`${documentUrl}?download=1`}
                        className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-4 text-xs text-slate-400">
          Showing the latest {documents.length} documents.
        </p>
      </div>
    </div>
  );
}
