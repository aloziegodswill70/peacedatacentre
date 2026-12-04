"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type InvitationDetails = {
  email: string;
  organizationName: string;
  expiresAt: string;
  accountExists: boolean;
  signedInEmail: string | null;
};

export default function InvitationAcceptanceForm({
  token,
}: {
  token: string;
}) {
  const router = useRouter();

  const [invitation, setInvitation] = useState<InvitationDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function verifyInvitation() {
      if (!/^[a-f0-9]{64}$/i.test(token)) {
        setError("This invitation link is invalid or incomplete.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `/api/invitations/accept?token=${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to verify this invitation.");
        }

        if (!cancelled) {
          setInvitation({
            email: data.email,
            organizationName: data.organizationName,
            expiresAt: data.expiresAt,
            accountExists: Boolean(data.accountExists),
            signedInEmail:
              typeof data.signedInEmail === "string"
                ? data.signedInEmail
                : null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify this invitation.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void verifyInvitation();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const signedInMismatch = Boolean(
    invitation?.signedInEmail &&
      invitation.signedInEmail.toLowerCase() !== invitation.email.toLowerCase(),
  );

  const signedInMatch = Boolean(
    invitation?.signedInEmail &&
      invitation.signedInEmail.toLowerCase() === invitation.email.toLowerCase(),
  );

  const loginReturnTo = `/accept-invitation?token=${encodeURIComponent(token)}`;
  const loginUrl = `/login?returnTo=${encodeURIComponent(loginReturnTo)}`;

  async function handleSignOutAndSwitchAccount() {
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Unable to sign out. Please try again.",
        );
      }

      router.replace(loginUrl);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign out. Please try again.",
      );
      setSubmitting(false);
    }
  }

  async function acceptInvitation(payload: {
    token: string;
    name?: string;
    password?: string;
  }) {
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to accept this invitation.");
      }

      router.replace(
        typeof data.redirectTo === "string" &&
          data.redirectTo.startsWith("/") &&
          !data.redirectTo.startsWith("//")
          ? data.redirectTo
          : "/organizations",
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to accept this invitation. Please try again.",
      );
      setSubmitting(false);
    }
  }

  async function handleCreateAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!invitation) {
      setError("This invitation cannot be used.");
      return;
    }

    if (name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 12 || password.length > 128) {
      setError("Your password must contain 12–128 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    await acceptInvitation({
      token,
      name: name.trim(),
      password,
    });
  }

  async function handleAcceptForExistingAccount() {
    await acceptInvitation({ token });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="text-2xl font-bold tracking-tight text-slate-900">
            PeaceData<span className="text-blue-700">Center</span>
          </Link>
          <p className="mt-3 text-sm text-slate-500">
            Secure organization workspace
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          {loading ? (
            <div className="py-12 text-center">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-700" />
              <p className="mt-5 text-sm text-slate-600">
                Verifying your invitation...
              </p>
            </div>
          ) : error && !invitation ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-xl text-red-600">
                !
              </div>
              <h1 className="mt-5 text-xl font-bold text-slate-900">
                Invitation unavailable
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">{error}</p>
              <Link
                href="/login"
                className="mt-7 inline-flex rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Go to sign in
              </Link>
            </div>
          ) : invitation ? (
            <>
              <div className="mb-7">
                <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
                  Organization invitation
                </p>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">
                  {invitation.accountExists
                    ? "Join your organization"
                    : "Create your account"}
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  You've been invited to join an organization on PeaceDataCenter.
                  {invitation.accountExists
                    ? " Use your existing account to accept this invitation."
                    : " Set up your account to get started."}
                </p>
              </div>

              <div className="mb-7 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                  Invited organization
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {invitation.organizationName}
                </p>
                <p className="mt-1 break-all text-sm text-slate-600">
                  {invitation.email}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  Invitation expires:{" "}
                  {new Date(invitation.expiresAt).toLocaleString("en-GB", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>

              {signedInMismatch ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
                    You are signed in as {invitation.signedInEmail}, but this
                    invitation was sent to {invitation.email}. Sign out of the
                    current account, then reopen this invitation link.
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSignOutAndSwitchAccount()}
                    disabled={submitting}
                    className="flex w-full items-center justify-center rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? "Signing out..." : "Sign out and switch account"}
                  </button>
                </div>
              ) : invitation.accountExists ? (
                signedInMatch ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
                      You are signed in with the invited email address. You can
                      accept this invitation using your existing account.
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleAcceptForExistingAccount()}
                      disabled={submitting}
                      className="w-full rounded-lg bg-blue-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting ? "Joining organization..." : "Accept invitation"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm leading-6 text-slate-600">
                      An account already exists for this email address. Sign in
                      with that account to continue. You will return to this
                      invitation after signing in.
                    </p>
                    <Link
                      href={loginUrl}
                      className="flex w-full items-center justify-center rounded-lg bg-blue-700 px-5 py-3.5 text-sm font-semibold text-white hover:bg-blue-800"
                    >
                      Sign in and accept invitation
                    </Link>
                  </div>
                )
              ) : (
                <form onSubmit={handleCreateAccount} className="space-y-5">
                  <div>
                    <label htmlFor="account-name" className="mb-2 block text-sm font-semibold text-slate-700">
                      Your full name
                    </label>
                    <input
                      id="account-name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={120}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Enter your full name"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label htmlFor="account-password" className="mb-2 block text-sm font-semibold text-slate-700">
                      Create password
                    </label>
                    <input
                      id="account-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="At least 12 characters"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label htmlFor="account-confirm-password" className="mb-2 block text-sm font-semibold text-slate-700">
                      Confirm password
                    </label>
                    <input
                      id="account-confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Enter your password again"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(event) => setShowPassword(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-blue-700"
                    />
                    Show password
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-blue-700 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting
                      ? "Creating your account..."
                      : "Accept invitation and create account"}
                  </button>

                  <p className="text-center text-xs leading-5 text-slate-500">
                    By continuing, you will join this organization and gain
                    access to its workspace.
                  </p>
                </form>
              )}

              {error && (
                <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}
            </>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
