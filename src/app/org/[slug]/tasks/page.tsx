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
  }).format(value);
}

export default async function TasksPage({ params }: PageProps) {
  const { slug } = await params;
  const { organization, membership } =
    await requireOrganizationContext(slug);

  const isManager = MANAGER_ROLES.includes(membership.role);
  const base = `/org/${encodeURIComponent(slug)}`;

  const assignments = await prisma.clientFormAssignment.findMany({
    where: {
      organizationId: organization.id,
      form: {
        status: "PUBLISHED",
      },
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
      createdAt: true,
      client: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          clientReference: true,
          status: true,
        },
      },
      form: {
        select: {
          id: true,
          name: true,
          description: true,
          versions: {
            where: {
              publishedAt: {
                not: null,
              },
            },
            orderBy: {
              version: "desc",
            },
            take: 1,
            select: {
              id: true,
              version: true,
              publishedAt: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 500,
  });

  const tasks = assignments.filter(
    (assignment) => assignment.form.versions.length > 0,
  );

  const uniqueClients = new Set(
    tasks.map((task) => task.client.id),
  );

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div>
          <p className="text-sm font-semibold text-blue-700">
            {isManager ? "Management workspace" : "Staff workspace"}
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            My Forms & Tasks
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Published forms assigned to clients you are authorised to access.
            Open a client to start a new form submission or continue working
            with that client.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Assigned form tasks</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {tasks.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Clients with assigned forms</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {uniqueClients.size}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Published form templates</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {new Set(tasks.map((task) => task.form.id)).size}
            </p>
          </div>
        </div>

        <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-slate-900">
              Assigned forms
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Each item represents a form assigned to a client.
            </p>
          </div>

          {tasks.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-semibold text-slate-800">
                No assigned form tasks yet
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Published forms assigned to your accessible clients will
                appear here.
              </p>
              <Link
                href={`${base}/clients`}
                className="mt-5 inline-flex rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                View my clients
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.map((task) => {
                const clientName =
                  `${task.client.firstName} ${task.client.lastName}`;

                const latestVersion = task.form.versions[0];

                return (
                  <div
                    key={task.id}
                    className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">
                          {task.form.name}
                        </h3>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          Published
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-slate-600">
                        {clientName} · {task.client.clientReference}
                      </p>

                      {task.form.description ? (
                        <p className="mt-1 text-sm text-slate-500">
                          {task.form.description}
                        </p>
                      ) : null}

                      <p className="mt-2 text-xs text-slate-400">
                        Version {latestVersion.version}
                        {" · "}Assigned {formatDate(task.createdAt)}
                      </p>
                    </div>

                    <Link
                      href={`${base}/clients/${encodeURIComponent(task.client.id)}`}
                      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                    >
                      Open client forms
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-4 text-xs text-slate-400">
          Showing up to {tasks.length} assigned form tasks.
        </p>
      </div>
    </div>
  );
}
