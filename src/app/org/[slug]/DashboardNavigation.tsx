"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";

type Props = {
  slug: string;
  organizationName: string;
  userName: string;
  userEmail: string;
  role: string;
  isManager: boolean;
  children: React.ReactNode;
};

export default function DashboardNavigation({
  slug,
  organizationName,
  userName,
  userEmail,
  role,
  isManager,
  children,
}: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const base = `/org/${encodeURIComponent(slug)}`;

  const navigation = isManager
    ? [
        { label: "Overview", href: base, icon: "⌂" },
        { label: "Clients Directory", href: `${base}/clients`, icon: "♙" },
        { label: "Forms & Templates", href: `${base}/forms`, icon: "▤" },
        { label: "Document Categories", href: `${base}/document-categories`, icon: "▤" },
        { label: "Staff Directory", href: `${base}/staff`, icon: "♧" },
        { label: "Submissions & Records", href: `${base}/submissions`, icon: "▣" },
        { label: "Documents", href: `${base}/documents`, icon: "▤" },
      ]
    : [
        { label: "Overview", href: base, icon: "⌂" },
        { label: "My Clients", href: `${base}/clients`, icon: "♙" },
        { label: "My Forms & Tasks", href: `${base}/tasks`, icon: "▤" },
        { label: "Saved Drafts", href: `${base}/submissions?status=DRAFT`, icon: "◷" },
        { label: "Submissions & Records", href: `${base}/submissions`, icon: "▣" },
        { label: "Documents", href: `${base}/documents`, icon: "▤" },
      ];

  function isActive(href: string) {
    const [route, query] = href.split("?");
    const isExactRoute = pathname === route;
    const isChildRoute =
      route !== base && pathname.startsWith(`${route}/`);

    if (query) {
      const expectedParams = new URLSearchParams(query);

      for (const [key, value] of expectedParams.entries()) {
        if (searchParams.get(key) !== value) return false;
      }

      return isExactRoute;
    }

    if (
      route.endsWith("/submissions") &&
      searchParams.get("status") === "DRAFT"
    ) {
      return false;
    }

    return isExactRoute || isChildRoute;
  }

  const currentPage =
    navigation.find((item) => isActive(item.href))?.label ||
    "Organisation workspace";

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950 text-white">
      <div className="border-b border-white/10 px-6 py-6">
        <Link
          href={base}
          onClick={() => setMobileOpen(false)}
          className="text-xl font-bold tracking-tight"
        >
          PeaceData<span className="text-blue-400">Center</span>
        </Link>

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Organisation
        </p>
        <p className="mt-2 break-words text-sm font-semibold text-white">
          {organizationName}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>

        {navigation.map((item) => {
          const active = isActive(item.href);

          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="w-6 text-center text-lg" aria-hidden="true">
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-xl bg-white/5 p-3">
          <p className="truncate text-sm font-semibold text-white">
            {userName || userEmail}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {role.replace("_", " ")}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-950/60"
          />
          <div className="relative h-full w-72 max-w-[85vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg bg-white/10 px-3 py-2 text-sm text-white"
            >
              Close
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex min-h-[72px] items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-lg text-slate-700 lg:hidden"
              aria-label="Open navigation"
            >
              ☰
            </button>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {currentPage}
              </p>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {organizationName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-48 truncate text-sm font-semibold text-slate-800">
                {userName || userEmail}
              </p>
              <p className="text-xs text-slate-500">
                {role.replace("_", " ")}
              </p>
            </div>
            <LogoutButton />
          </div>
        </header>

        <main className="min-h-[calc(100vh-72px)]">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 lg:px-8">
          {organizationName} · PeaceDataCenter
        </footer>
      </div>
    </div>
  );
}

