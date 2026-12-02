import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export default async function OrganizationsPage() {
  const user = await requireUser();

  if (user.platformRole === "SUPER_ADMIN") {
    redirect("/platform");
  }

  if (user.memberships.length === 1) {
    redirect(`/org/${user.memberships[0].organization.slug}`);
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="text-xl font-bold tracking-tight text-slate-900">
            PeaceData<span className="text-blue-700">Center</span>
          </Link>

          <LogoutButton />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
          Your account
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Your organizations
        </h1>

        <p className="mt-2 text-slate-600">
          Select an organization to open its workspace.
        </p>

        {user.memberships.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-2xl text-blue-700">
              !
            </div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              No active organization access
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              Your account does not currently have an active organization
              membership. If your organization recently applied, its
              application may still be awaiting review.
            </p>

            <Link
              href="/"
              className="mt-6 inline-flex rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Return to homepage
            </Link>
          </div>
        ) : (
          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {user.memberships.map((membership) => (
              <Link
                key={membership.id}
                href={`/org/${membership.organization.slug}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-xl font-bold text-blue-700">
                  {membership.organization.name.charAt(0).toUpperCase()}
                </div>

                <h2 className="mt-5 text-lg font-bold text-slate-900 group-hover:text-blue-700">
                  {membership.organization.name}
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Your role: {membership.role.replace("_", " ")}
                </p>

                <p className="mt-5 text-sm font-semibold text-blue-700">
                  Open workspace →
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}