import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Digital forms",
    description:
      "Build, customize, publish and manage organization-specific forms without relying on rigid templates.",
  },
  {
    number: "02",
    title: "Client records",
    description:
      "Keep client information organized in a secure workspace designed around your organization's needs.",
  },
  {
    number: "03",
    title: "Document management",
    description:
      "Keep important supporting documents connected to the relevant client records and submissions.",
  },
  {
    number: "04",
    title: "Team collaboration",
    description:
      "Give staff appropriate access through organization roles and controlled team permissions.",
  },
];

const steps = [
  {
    number: "01",
    title: "Register your organization",
    description: "Submit your organization's details for platform review.",
  },
  {
    number: "02",
    title: "Set up your workspace",
    description: "Get your organization workspace and configure your team.",
  },
  {
    number: "03",
    title: "Build your forms",
    description: "Create the digital forms and records your organization needs.",
  },
  {
    number: "04",
    title: "Manage your operations",
    description: "Collect submissions, organize documents and manage client records.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-900">
      <header className="relative z-10 border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2447a8] text-xl font-bold text-white shadow-sm">
              P
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-[#172f70]">
                PeaceDataCenter
              </p>
              <p className="text-[11px] font-medium tracking-wide text-slate-500">
                ORGANIZATION MANAGEMENT
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#platform" className="transition hover:text-[#2447a8]">
              Platform
            </a>
            <a href="#features" className="transition hover:text-[#2447a8]">
              Features
            </a>
            <a href="#how-it-works" className="transition hover:text-[#2447a8]">
              How it works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center rounded-lg bg-[#2447a8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#19377f] sm:px-5"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section id="platform" className="relative bg-[#f6f8fc]">
        <div className="absolute -right-32 -top-40 h-[480px] w-[480px] rounded-full bg-blue-100/60 blur-3xl" />
        <div className="absolute -bottom-40 -left-32 h-[400px] w-[400px] rounded-full bg-indigo-100/50 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-28">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-semibold text-[#2447a8] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              A workspace built around your organization
            </div>

            <h1 className="max-w-2xl text-4xl font-bold leading-[1.12] tracking-tight text-[#172f70] sm:text-5xl lg:text-6xl">
              Your organization.
              <span className="block text-[#315bc0]">
                Your data. Your workspace.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
              Bring your organization's forms, client records, documents and
              team workflows together in one secure digital workspace.
              Designed to adapt to the way your organization works.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex h-13 items-center justify-center rounded-xl bg-[#2447a8] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:-translate-y-0.5 hover:bg-[#19377f]"
              >
                Register your organization
                <span className="ml-3 text-lg">→</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex h-13 items-center justify-center rounded-xl border border-slate-200 bg-white px-7 py-4 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50"
              >
                Sign in to your workspace
              </Link>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-2">
                <span className="text-emerald-600">✓</span>
                Organization-specific workspaces
              </span>
              <span className="flex items-center gap-2">
                <span className="text-emerald-600">✓</span>
                Role-based access
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-5 rounded-[2rem] bg-blue-200/40 blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-blue-950/10">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Organization overview
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Your workspace at a glance
                  </p>
                </div>
                <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-[#2447a8]">
                  Workspace
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-5 sm:gap-4 sm:p-6">
                <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-4">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-lg text-[#2447a8]">
                    ▤
                  </div>
                  <p className="text-2xl font-bold text-slate-800">Forms</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Custom digital forms
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-4">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-lg text-emerald-700">
                    ◉
                  </div>
                  <p className="text-2xl font-bold text-slate-800">Clients</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Organized client records
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-4">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-violet-100 text-lg text-violet-700">
                    ▧
                  </div>
                  <p className="text-2xl font-bold text-slate-800">Files</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Supporting documents
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-[#f8faff] p-4">
                  <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-lg text-amber-700">
                    ♧
                  </div>
                  <p className="text-2xl font-bold text-slate-800">Team</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Staff and permissions
                  </p>
                </div>
              </div>

              <div className="mx-5 mb-5 rounded-xl bg-[#172f70] p-5 text-white sm:mx-6 sm:mb-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                  One connected workspace
                </p>
                <p className="mt-2 text-lg font-semibold">
                  Everything organized around your organization.
                </p>
                <div className="mt-5 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="text-xs text-blue-100">
                    Built for independent organizations
                  </span>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-5 -right-3 hidden rounded-xl border border-slate-100 bg-white px-5 py-3 shadow-xl sm:block">
              <p className="text-xs font-semibold text-slate-800">
                One organization at a time
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Separate and controlled access
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#315bc0]">
            The platform
          </p>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#172f70] sm:text-4xl">
            The tools your organization needs, working together.
          </h2>
          <p className="mt-5 text-base leading-8 text-slate-500">
            A flexible foundation for managing information, supporting your
            team and organizing everyday operations.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feature) => (
            <article
              key={feature.number}
              className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-950/5"
            >
              <p className="text-sm font-bold tracking-widest text-[#315bc0]">
                {feature.number}
              </p>
              <h3 className="mt-7 text-lg font-bold text-slate-900">
                {feature.title}
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-500">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="bg-[#f6f8fc] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#315bc0]">
              Getting started
            </p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#172f70] sm:text-4xl">
              From registration to your own workspace.
            </h2>
            <p className="mt-5 text-base leading-8 text-slate-500">
              Every organization gets its own workspace, with access managed
              through the PeaceDataCenter platform.
            </p>
          </div>

          <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.number} className="relative">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2447a8] text-sm font-bold text-white shadow-md shadow-blue-900/15">
                  {step.number}
                </div>
                <h3 className="mt-6 text-base font-bold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-slate-500">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#172f70] px-7 py-12 text-center text-white sm:px-12 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">
            Start with your organization
          </p>
          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            Give your team a better way to organize its work.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-blue-100/80">
            Request your organization's PeaceDataCenter workspace and take
            the first step toward more organized digital operations.
          </p>
          <Link
            href="/register"
            className="mt-8 inline-flex items-center justify-center rounded-xl bg-white px-7 py-4 text-sm font-bold text-[#172f70] transition hover:bg-blue-50"
          >
            Request an organization workspace
            <span className="ml-3 text-lg">→</span>
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 text-sm sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
          <div>
            <p className="font-bold text-[#172f70]">PeaceDataCenter</p>
            <p className="mt-1 text-xs text-slate-400">
              Organization Management Platform
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-500">
            <Link href="/login" className="hover:text-[#2447a8]">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-[#2447a8]">
              Register organization
            </Link>
          </div>
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} PeaceDataCenter. All rights reserved.
          </p>
        </div>
      </footer>
    </main>
  );
}
