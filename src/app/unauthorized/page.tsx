import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl font-bold text-red-600">
          !
        </div>

        <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-red-600">
          Access denied
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          You cannot access this workspace
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your account does not have permission to view this page.
          Check that you are signed in with the correct organization account.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/organizations"
            className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
          >
            My organizations
          </Link>

          <Link
            href="/login"
            className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}