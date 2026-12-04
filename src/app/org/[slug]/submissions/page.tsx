import Link from "next/link";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ status?: string }>;
};

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

function formatDate(value: Date | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

function statusStyle(status: string) {
  if (status === "DRAFT") return "bg-amber-50 text-amber-700";
  if (status === "REVIEWED") return "bg-emerald-50 text-emerald-700";
  return "bg-blue-50 text-blue-700";
}

export default async function SubmissionsPage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { status } = await searchParams;
  const { organization, membership } =
    await requireOrganizationContext(slug);

  const draftsOnly = status === "DRAFT";
  const isManager = MANAGER_ROLES.includes(membership.role);
  const base = `/org/${encodeURIComponent(slug)}`;

  const submissions = await prisma.formSubmission.findMany({
    where: {
      organizationId: organization.id,
      ...(draftsOnly ? { status: "DRAFT" as const } : {}),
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
          }
        : {}),
    },
    select: {
      id: true,
      clientId: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      submittedAt: true,
      submittedById: true,
      form: {
        select: {
          name: true,
        },
      },
      formVersion: {
        select: {
          version: true,
        },
      },
      client: {
        select: {
          firstName: true,
          lastName: true,
          clientReference: true,
        },
      },
      submittedBy: {
        select: {
          name: true,
          email: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const drafts = submissions.filter((item) => item.status === "DRAFT");
  const completed = submissions.filter((item) => item.status !== "DRAFT");

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-700">
              {isManager ? "Management workspace" : "Staff workspace"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {draftsOnly ? "Saved Drafts" : "Submissions & Records"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500">
              {isManager
                ? draftsOnly
                  ? "Review saved drafts across your organisation."
                  : "View and track form drafts and submitted records across your organisation."
                : draftsOnly
                  ? "View saved drafts for clients assigned to you."
                  : "View form drafts and submitted records for clients assigned to you."}
            </p>
          </div>

          <Link
            href={`${base}/clients`}
            className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Open clients
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Total records</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {submissions.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Saved drafts</p>
            <p className="mt-2 text-3xl font-bold text-amber-600">
              {drafts.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Submitted / reviewed</p>
            <p className="mt-2 text-3xl font-bold text-emerald-600">
              {completed.length}
            </p>
          </div>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-slate-900">All form records</h2>
            <p className="mt-1 text-sm text-slate-500">
              Drafts are visible to authorised users. Only the draft creator can edit or submit that draft.
            </p>
          </div>

          {submissions.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-semibold text-slate-800">
                No form records yet
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Forms started for your accessible clients will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.map((submission) => {
                const clientName =
                  `${submission.client.firstName} ${submission.client.lastName}`;

                return (
                  <div
                    key={submission.id}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">
                          {submission.form.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(submission.status)}`}
                        >
                          {submission.status}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-slate-600">
                        {clientName} · {submission.client.clientReference}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Version {submission.formVersion.version}
                        {" · "}Saved by{" "}
                        {submission.submittedBy?.name ||
                          submission.submittedBy?.email ||
                          "Unknown user"}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Last updated {formatDate(submission.updatedAt)}
                        {submission.submittedAt
                          ? ` · Submitted ${formatDate(submission.submittedAt)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`${base}/clients/${encodeURIComponent(submission.clientId)}`}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Client
                      </Link>
                      <Link
                        href={`${base}/clients/${encodeURIComponent(submission.clientId)}/submissions/${encodeURIComponent(submission.id)}`}
                        className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                      >
                        {submission.status === "DRAFT" ? "Open draft" : "View record"}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-4 text-xs text-slate-400">
          Showing the latest {submissions.length} records.
        </p>
      </div>
    </div>
  );
}

