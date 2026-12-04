"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const result = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await result.json();

      if (!result.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Unable to sign in. Please check your details.",
        );
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const returnTo = params.get("returnTo");

      const safeReturnTo =
        returnTo &&
        returnTo.startsWith("/") &&
        !returnTo.startsWith("//")
          ? returnTo
          : null;

      const safeServerRedirect =
        typeof data.redirectTo === "string" &&
        data.redirectTo.startsWith("/") &&
        !data.redirectTo.startsWith("//")
          ? data.redirectTo
          : "/pending";

      const destination = safeReturnTo || safeServerRedirect;

      router.replace(destination);
      router.refresh();
    } catch {
      setError("A connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#172f70] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
        <div className="absolute -bottom-48 -left-24 h-[32rem] w-[32rem] rounded-full border border-white/10" />
        <div className="absolute bottom-20 right-12 h-64 w-64 rounded-full bg-blue-400/10 blur-3xl" />

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-xl font-bold text-[#2447a8]">
            P
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">PeaceDataCenter</p>
            <p className="text-xs text-blue-200">Organization Management Platform</p>
          </div>
        </Link>

        <div className="relative z-10 max-w-xl py-16">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-blue-100">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            A better way to manage support services
          </div>

          <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            Your organization.
            <br />
            Your people.
            <br />
            <span className="text-blue-300">One connected platform.</span>
          </h1>

          <p className="mt-7 max-w-lg text-base leading-8 text-blue-100/80">
            Manage client records, build digital forms, organize documents,
            and coordinate essential support services in one secure workspace.
          </p>

          <div className="mt-12 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/15 bg-white/10 p-5">
              <div className="mb-3 text-2xl">⌘</div>
              <p className="font-semibold">Organized records</p>
              <p className="mt-1 text-sm leading-6 text-blue-100/70">
                Keep important information accessible to your team.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/10 p-5">
              <div className="mb-3 text-2xl">▤</div>
              <p className="font-semibold">Flexible digital forms</p>
              <p className="mt-1 text-sm leading-6 text-blue-100/70">
                Build forms around the way your organization works.
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-blue-200/70">
          Secure organization management · PeaceDataCenter
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-12 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2447a8] text-lg font-bold text-white">
              P
            </div>
            <div>
              <p className="font-bold text-[#172f70]">PeaceDataCenter</p>
              <p className="text-xs text-slate-500">Organization Management Platform</p>
            </div>
          </Link>

          <div className="mb-9">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-[#2447a8]">
              Welcome back
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Sign in to your account
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Enter your account details to access your workspace.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@organization.com"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-20 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute inset-y-0 right-0 px-4 text-xs font-semibold text-[#2447a8] hover:text-[#19377f]"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2447a8] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#19377f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Signing in...
                </span>
              ) : (
                "Sign in to PeaceDataCenter"
              )}
            </button>
          </form>

          <div className="my-8 border-t border-slate-100" />

          <p className="text-center text-sm text-slate-500">
            Is your organization new to PeaceDataCenter?
          </p>
          <Link
            href="/register"
            className="mt-3 flex h-12 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#2447a8] transition hover:border-[#2447a8] hover:bg-blue-50"
          >
            Apply for organization access
          </Link>

          <p className="mt-10 text-center text-xs leading-6 text-slate-400">
            Access is subject to organization approval and account permissions.
            <br />
            © {new Date().getFullYear()} PeaceDataCenter
          </p>
        </div>
      </section>
    </main>
  );
}
