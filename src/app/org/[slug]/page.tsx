import Link from "next/link";
import { requireOrganizationContext } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

function getLastSixMonths() {
  const now = new Date();

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - 5 + index,
      1,
    );

    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      label: date.toLocaleDateString("en", {
        month: "short",
        year: "2-digit",
      }),
      count: 0,
    };
  });
}

export default async function OrganizationDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, organization, membership } =
    await requireOrganizationContext(slug);

  const isManager = MANAGER_ROLES.includes(membership.role);

  if (!isManager) {
    const [myDraftCount, mySubmittedCount] = await Promise.all([
      prisma.formSubmission.count({
        where: {
          organizationId: organization.id,
          submittedById: user.id,
          status: "DRAFT",
        },
      }),
      prisma.formSubmission.count({
        where: {
          organizationId: organization.id,
          submittedById: user.id,
          status: { in: ["SUBMITTED", "REVIEWED"] },
        },
      }),
    ]);

    const [assignedClients, assignedClientCount] = await Promise.all([
      prisma.client.findMany({
        where: {
          organizationId: organization.id,
          assignments: {
            some: {
              organizationId: organization.id,
              membershipId: membership.id,
            },
          },
        },
        select: {
          id: true,
          clientReference: true,
          firstName: true,
          lastName: true,
          status: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 12,
      }),
      prisma.client.count({
        where: {
          organizationId: organization.id,
          assignments: {
            some: {
              organizationId: organization.id,
              membershipId: membership.id,
            },
          },
        },
      }),
    ]);

    return (
      <div className="px-4 py-6 sm:px-6 lg:px-8"><div className="w-full">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            Staff workspace
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Welcome, {user.name || "Team member"}
          </h1>

          <p className="mt-2 text-slate-600">
            Your work area for {organization.name}.
          </p>

          <section className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                label: "My assigned clients",
                value: assignedClientCount,
                description: "Clients assigned to your account",
                icon: "♙",
              },
              {
                label: "Saved drafts",
                value: myDraftCount,
                description: "Forms you have saved but not submitted",
                icon: "▤",
              },
              {
                label: "Submitted records",
                value: mySubmittedCount,
                description: "Forms you have submitted or completed",
                icon: "✓",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {item.label}
                  </p>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700">
                    {item.icon}
                  </span>
                </div>
                <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                  {item.value}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
            ))}
          </section>

          <section className="mt-8">
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Assigned Clients
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Clients assigned to you by your organization manager.
                </p>
              </div>

              <Link
                href={`/org/${encodeURIComponent(slug)}/clients`}
                className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800"
              >
                Open Client Directory →
              </Link>
            </div>

            {assignedClients.length > 0 ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {assignedClients.map((client) => (
                    <Link
                      key={client.id}
                      href={`/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(client.id)}`}
                      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-slate-900 group-hover:text-blue-700">
                            {client.firstName} {client.lastName}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Ref: {client.clientReference}
                          </p>
                        </div>

                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                          {client.status.replace("_", " ")}
                        </span>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-xs text-slate-500">
                          Updated {client.updatedAt.toLocaleDateString()}
                        </span>
                        <span className="text-sm font-semibold text-blue-700">
                          Open profile →
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                {assignedClientCount > assignedClients.length && (
                  <p className="mt-4 text-sm text-slate-500">
                    Showing {assignedClients.length} of {assignedClientCount} assigned clients.
                    Use the Client Directory to view the full list.
                  </p>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <h3 className="font-semibold text-slate-900">
                  No clients assigned yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  When your organization manager assigns clients to you,
                  their records will appear here automatically.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  const now = new Date();
  const months = getLastSixMonths();

  const firstMonth = new Date(
    months[0].year,
    months[0].month,
    1,
  );

  const [
    clientCount,
    formCount,
    submissionCount,
    documentCount,
    recentClients,
  ] = await Promise.all([
    prisma.client.count({
      where: { organizationId: organization.id },
    }),
    prisma.form.count({
      where: { organizationId: organization.id },
    }),
    prisma.formSubmission.count({
      where: { organizationId: organization.id },
    }),
    prisma.document.count({
      where: { organizationId: organization.id },
    }),
    prisma.client.findMany({
      where: {
        organizationId: organization.id,
        createdAt: { gte: firstMonth },
      },
      select: { createdAt: true },
    }),
  ]);

  for (const client of recentClients) {
    const month = months.find(
      (item) =>
        item.year === client.createdAt.getFullYear() &&
        item.month === client.createdAt.getMonth(),
    );

    if (month) month.count += 1;
  }

  const maxMonthlyCount = Math.max(
    1,
    ...months.map((month) => month.count),
  );

  const stats = [
    {
      label: "Total clients",
      value: clientCount,
      description: "Registered client profiles",
    },
    {
      label: "Digital forms",
      value: formCount,
      description: "Organization form templates",
    },
    {
      label: "Form submissions",
      value: submissionCount,
      description: "Saved and submitted records",
    },
    {
      label: "Documents",
      value: documentCount,
      description: "Client-related documents",
    },
  ];

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8"><div className="w-full">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            Organization dashboard
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {organization.name}
          </h1>

          <p className="mt-2 text-slate-600">
            Manage your clients, staff, records and organization activity.
          </p>
        </div>

        <section>
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Organization directories
          </h2>

          <div className="grid gap-5 lg:grid-cols-3">
            <Link
              href={`/org/${encodeURIComponent(slug)}/clients`}
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl text-blue-700">
                <span aria-hidden="true">♙</span>
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900 group-hover:text-blue-700">
                Client Directory
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Register clients, open individual profiles, manage their
                information, forms, documents and activity history.
              </p>

              <span className="mt-5 inline-flex text-sm font-semibold text-blue-700">
                Open Client Directory →
              </span>
            </Link>

            <Link
              href={`/org/${encodeURIComponent(slug)}/staff`}
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-2xl text-indigo-700">
                <span aria-hidden="true">♧</span>
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900 group-hover:text-blue-700">
                Staff Directory
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Create staff accounts, manage organization memberships,
                review staff activity and control access.
              </p>

              <span className="mt-5 inline-flex text-sm font-semibold text-blue-700">
                Open Staff Directory →
              </span>
            </Link>

            <Link
              href={`/org/${encodeURIComponent(slug)}/forms`}
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-2xl text-violet-700">
                <span aria-hidden="true">▤</span>
              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900 group-hover:text-blue-700">
                Forms & Templates
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Create reusable digital forms, manage templates, publish
                versions and assign forms to clients.
              </p>

              <span className="mt-5 inline-flex text-sm font-semibold text-blue-700">
                Open Forms Library →
              </span>
            </Link>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Organization analytics
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              An overview of your organization's records and activity.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <p className="text-sm font-medium text-slate-500">
                  {stat.label}
                </p>

                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {stat.value}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  {stat.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Client registrations
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                New client profiles created over the last six months.
              </p>
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {recentClients.length} registrations
            </p>
          </div>

          <div className="mt-8 grid grid-cols-6 gap-3">
            {months.map((month) => {
              const height =
                month.count === 0
                  ? 4
                  : Math.max(
                      12,
                      (month.count / maxMonthlyCount) * 120,
                    );

              return (
                <div
                  key={`${month.year}-${month.month}`}
                  className="flex flex-col items-center"
                >
                  <span className="mb-2 text-sm font-bold text-slate-800">
                    {month.count}
                  </span>

                  <div className="flex h-32 w-full items-end justify-center rounded-lg bg-slate-50">
                    <div
                      className="w-full max-w-12 rounded-t-md bg-blue-600"
                      style={{ height: `${height}px` }}
                      title={`${month.count} registrations`}
                    />
                  </div>

                  <span className="mt-3 text-xs font-medium text-slate-500">
                    {month.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}


