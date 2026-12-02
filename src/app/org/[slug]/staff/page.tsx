import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/authorization";
import LogoutButton from "@/components/LogoutButton";
import StaffManager from "./StaffManager";

const MANAGER_ROLES = ["OWNER", "ADMIN", "MANAGER"];

export default async function StaffDirectoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, organization, membership } =
    await requireOrganizationContext(slug);

  if (!MANAGER_ROLES.includes(membership.role)) {
    redirect(`/org/${encodeURIComponent(slug)}`);
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5">
          <div>
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              PeaceData<span className="text-blue-700">Center</span>
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              Organization management
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">
                {user.name || user.email}
              </p>
              <p className="text-xs text-slate-500">
                {membership.role.replace("_", " ")}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-7">
          <Link
            href={`/org/${encodeURIComponent(slug)}`}
            className="text-sm font-semibold text-blue-700 hover:underline"
          >
            ← Organization dashboard
          </Link>
        </div>

        <StaffManager
          slug={slug}
          organizationName={organization.name}
        />
      </div>
    </main>
  );
}
