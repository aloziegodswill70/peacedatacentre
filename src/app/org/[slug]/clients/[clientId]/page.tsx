import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import ClientProfileActions from "./ClientProfileActions";
import ClientAssignmentManager from "./ClientAssignmentManager";
import ClientFormAssignmentManager from "./ClientFormAssignmentManager";
import ClientDocumentsManager from "./ClientDocumentsManager";
import ClientFormsWorkspace from "./ClientFormsWorkspace";

function formatDate(value: Date | null | undefined) {
  if (!value) return "Not provided";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(value);
}

function formatDateTime(value: Date | null | undefined) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

function formatAction(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default async function ClientProfilePage({
  params,
}: {
  params: Promise<{ slug: string; clientId: string }>;
}) {
  const { slug, clientId } = await params;
  const { user, organization, membership } = await requireOrganizationContext(slug);

  const isManager = ["OWNER", "ADMIN", "MANAGER"].includes(membership.role);

  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      organizationId: organization.id,
      ...(!isManager
        ? {
            assignments: {
              some: {
                organizationId: organization.id,
                membershipId: membership.id,
              },
            },
          }
        : {}),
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

  if (!client) notFound();

  const documentWhere = {
    organizationId: organization.id,
    clientId: client.id,
    ...(!isManager
      ? {
          OR: [
            { formSubmissionId: null },
            {
              formSubmission: {
                is: {
                  OR: [
                    { status: { not: "DRAFT" as const } },
                    { submittedById: user.id },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };
  const submissionWhere = {
    organizationId: organization.id,
    clientId: client.id,
    ...(!isManager
      ? {
          OR: [
            { submittedById: user.id },
            { status: { not: "DRAFT" as const } },
          ],
        }
      : {}),
  };

  const [
    submissions,
    documents,
    activity,
    submissionCount,
    documentCount,
  ] = await Promise.all([
    prisma.formSubmission.findMany({
      where: submissionWhere,
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        submittedAt: true,
        reviewedAt: true,
        form: {
          select: { name: true },
        },
        formVersion: {
          select: { version: true },
        },
        submittedBy: {
          select: { name: true, email: true },
        },
      },
    }),

    prisma.document.findMany({
      where: {
        organizationId: organization.id,
        clientId: client.id,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        createdAt: true,
        uploadedBy: {
          select: { name: true, email: true },
        },
      },
    }),

    prisma.auditLog.findMany({
      where: {
        organizationId: organization.id,
        entityType: "Client",
        entityId: client.id,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        action: true,
        createdAt: true,
        user: {
          select: { name: true, email: true },
        },
      },
    }),

    prisma.formSubmission.count({
      where: submissionWhere,
    }),

    prisma.document.count({
      where: documentWhere,
    }),
  ]);

  const statusStyles: Record<string, string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    INACTIVE: "bg-amber-50 text-amber-700",
    ARCHIVED: "bg-slate-100 text-slate-600",
  };

  const backHref = `/org/${encodeURIComponent(organization.slug)}/clients`;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5">
          <div>
            <Link
              href={`/org/${encodeURIComponent(organization.slug)}`}
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              PeaceData<span className="text-blue-700">Center</span>
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              Client management workspace
            </p>
          </div>

          <Link
            href={backHref}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to clients
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <nav className="text-sm text-slate-500">
          <Link href={backHref} className="hover:text-blue-700">
            Clients
          </Link>
          <span className="mx-2">/</span>
          <span className="font-medium text-slate-800">
            {client.clientReference}
          </span>
        </nav>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
                Client profile
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                {client.firstName} {client.lastName}
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Reference: {client.clientReference}
              </p>
            </div>

            <span
              className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${
                statusStyles[client.status] ?? "bg-slate-100 text-slate-600"
              }`}
            >
              {client.status}
            </span>
          </div>

          {["OWNER", "ADMIN", "MANAGER"].includes(membership.role) && (
            <ClientProfileActions
              slug={organization.slug}
              clientId={client.id}
              firstName={client.firstName}
              lastName={client.lastName}
              dateOfBirth={client.dateOfBirth?.toISOString() ?? null}
              email={client.email}
              phone={client.phone}
              status={client.status}
            />
          )}

          {isManager && (
            <>
              <ClientAssignmentManager
                slug={organization.slug}
                clientId={client.id}
              />
              <ClientFormAssignmentManager
                slug={organization.slug}
                clientId={client.id}
              />
            </>
          )}

          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Forms & submissions
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {submissionCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Documents
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {documentCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Profile created
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {formatDate(client.createdAt)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Last profile update
              </p>
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {formatDate(client.updatedAt)}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section
            id="information"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Information
            </h2>

            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  First name
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {client.firstName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Last name
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {client.lastName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Date of birth
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {formatDate(client.dateOfBirth)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Client reference
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {client.clientReference}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Email address
                </dt>
                <dd className="mt-1 break-words text-sm font-medium text-slate-800">
                  {client.email || "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Phone number
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {client.phone || "Not provided"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Organization
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              This client record belongs to:
            </p>
            <p className="mt-3 font-semibold text-slate-900">
              {organization.name}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Your access role: {membership.role.replace("_", " ")}
            </p>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Client information, submissions and attached documents are
              restricted to authorized members of this organization.
            </p>
          </section>
        </div>

        <ClientFormsWorkspace
          slug={organization.slug}
          clientId={client.id}
        />
        <section
          id="forms"
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Forms & submissions
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                The latest 20 submissions associated with this client.
              </p>
            </div>
            <span className="text-sm font-semibold text-slate-500">
              {submissionCount} total
            </span>
          </div>

          {submissions.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center">
              <p className="font-semibold text-slate-700">
                No form submissions yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Published organization forms can be completed for this client
                in the next workflow stage.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-3 py-3 font-semibold">Form</th>
                    <th className="px-3 py-3 font-semibold">Version</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Last updated</th>
                    <th className="px-3 py-3 font-semibold">Submitted by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((submission) => (
                    <tr key={submission.id}>
                      <td className="px-3 py-4 font-semibold text-slate-800">
  <Link
    href={`/org/${encodeURIComponent(organization.slug)}/clients/${encodeURIComponent(client.id)}/submissions/${encodeURIComponent(submission.id)}`}
    className="text-blue-700 hover:text-blue-900 hover:underline"
  >
    {submission.form.name}
  </Link>
</td>
                      <td className="px-3 py-4 text-slate-600">
                        v{submission.formVersion.version}
                      </td>
                      <td className="px-3 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {submission.status}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-slate-600">
                        {formatDateTime(submission.updatedAt)}
                      </td>
                      <td className="px-3 py-4 text-slate-600">
                        {submission.submittedBy?.name ||
                          submission.submittedBy?.email ||
                          "Unknown"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ClientDocumentsManager
          slug={organization.slug}
          clientId={client.id}
        />
        <section
          id="activity"
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-bold text-slate-900">
            Activity history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Recent recorded actions relating directly to this client profile.
          </p>

          {activity.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center">
              <p className="font-semibold text-slate-700">
                No activity history available
              </p>
              <p className="mt-1 text-sm text-slate-500">
                New client-related actions will appear here when recorded.
              </p>
            </div>
          ) : (
            <ol className="mt-5 divide-y divide-slate-100">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {formatAction(entry.action)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      By {entry.user?.name || entry.user?.email || "System"}
                    </p>
                  </div>
                  <time className="text-xs text-slate-500">
                    {formatDateTime(entry.createdAt)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">
          {organization.name} · PeaceDataCenter
        </footer>
      </div>
    </main>
  );
}






