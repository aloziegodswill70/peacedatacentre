import Link from "next/link";
import ApplicationActions from "./ApplicationActions";
import { requirePlatformAdmin } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";

function formatDate(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusStyle(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-green-50 text-green-700";
    case "REJECTED":
      return "bg-red-50 text-red-700";
    default:
      return "bg-amber-50 text-amber-700";
  }
}

export default async function PlatformDashboardPage() {
  const admin = await requirePlatformAdmin();

  const [
    organizationCount,
    activeOrganizationCount,
    pendingCount,
    approvedCount,
    rejectedCount,
    recentApplications,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { status: "ACTIVE" } }),
    prisma.organizationRegistration.count({ where: { status: "PENDING" } }),
    prisma.organizationRegistration.count({ where: { status: "APPROVED" } }),
    prisma.organizationRegistration.count({ where: { status: "REJECTED" } }),
    prisma.organizationRegistration.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        organizationName: true,
        contactName: true,
        email: true,
        status: true,
        createdAt: true,
      },
    }),
  ]);

  const stats = [
    {
      label: "Total organizations",
      value: organizationCount,
      detail: "Registered on the platform",
    },
    {
      label: "Active organizations",
      value: activeOrganizationCount,
      detail: "Currently active tenants",
    },
    {
      label: "Pending applications",
      value: pendingCount,
      detail: "Awaiting your review",
    },
    {
      label: "Approved applications",
      value: approvedCount,
      detail: "Successfully approved",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-xl font-bold tracking-tight text-slate-900">
            PeaceData<span className="text-blue-700">Center</span>
            <span className="ml-2 rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
              PLATFORM ADMIN
            </span>
          </Link>

          <div className="text-right">
            <p className="text-sm font-semibold text-slate-800">
              {admin.name || "Platform Administrator"}
            </p>
            <p className="text-xs text-slate-500">{admin.email}</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Platform overview
          </h1>
          <p className="mt-2 text-slate-600">
            Manage organizations, review applications, and oversee the platform.
          </p>
        </div>

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <p className="text-sm font-medium text-slate-500">{stat.label}</p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {stat.value}
              </p>
              <p className="mt-2 text-xs text-slate-500">{stat.detail}</p>
            </div>
          ))}
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="font-bold text-slate-900">Organization applications</h2>
                <p className="mt-1 text-sm text-slate-500">
                  The latest registration requests
                </p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                {pendingCount} awaiting review
              </span>
            </div>

            {recentApplications.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="font-semibold text-slate-800">
                  No applications yet
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  New organization registrations will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentApplications.map((application) => (
                  <div
                    key={application.id}
                    className="flex flex-col justify-between gap-3 px-6 py-5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {application.organizationName}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {application.contactName}
                      </p>
                      <p className="mt-1 break-all text-xs text-slate-500">
                        {application.email}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(application.status)}`}
                      >
                        {application.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDate(application.createdAt)}
                      </span>
                    </div>

                    {application.status === "PENDING" && (
                      <ApplicationActions applicationId={application.id} />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-bold text-slate-900">Application summary</h2>
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Pending</span>
                  <strong className="text-amber-700">{pendingCount}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Approved</span>
                  <strong className="text-green-700">{approvedCount}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Rejected</span>
                  <strong className="text-red-700">{rejectedCount}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-blue-950 p-6 text-white">
              <p className="text-sm font-semibold text-blue-200">
                Platform administration
              </p>
              <h2 className="mt-3 text-xl font-bold">
                Organization onboarding
              </h2>
              <p className="mt-2 text-sm leading-6 text-blue-100">
                Review each application before granting an organization access
                to its own workspace.
              </p>
              <p className="mt-5 text-xs text-blue-200">
                Review pending applications, approve eligible organizations,
                and securely share their owner invitation links.
              </p>
            </div>
          </aside>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">
          PeaceDataCenter Platform Administration
        </footer>
      </div>
    </main>
  );
}