"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function RegisterPage() {
  const [organizationName, setOrganizationName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const result = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          organizationName,
          contactName,
          email,
          phone,
          message,
        }),
      });

      const data = await result.json();

      if (!result.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Unable to submit your application. Please try again.",
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError("A connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f8fc] px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2447a8] text-lg font-bold text-white">
              P
            </div>
            <div>
              <p className="font-bold tracking-tight text-[#172f70]">
                PeaceDataCenter
              </p>
              <p className="text-xs text-slate-500">
                Organization Management Platform
              </p>
            </div>
          </Link>

          <Link
            href="/login"
            className="text-sm font-semibold text-[#2447a8] hover:underline"
          >
            Sign in
          </Link>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#172f70] px-7 py-9 text-white sm:px-10">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
              Organization onboarding
            </p>
            <h1 className="text-3xl font-bold tracking-tight">
              Bring your organization to PeaceDataCenter
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100/80">
              Tell us about your organization. Our platform team will review
              your application before access is granted.
            </p>
          </div>

          <div className="p-7 sm:p-10">
            {submitted ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-600">
                  ✓
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Application received!
                </h2>
                <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-slate-500">
                  Your organization application has been submitted successfully.
                  Our platform team will review the information and follow up
                  using the email address you provided.
                </p>
                <Link
                  href="/login"
                  className="mt-8 inline-flex h-12 items-center justify-center rounded-xl bg-[#2447a8] px-7 text-sm font-semibold text-white transition hover:bg-[#19377f]"
                >
                  Return to sign in
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-8">
                  <h2 className="text-xl font-bold text-slate-900">
                    Organization details
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Complete the details below to request an organization
                    workspace.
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

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label
                      htmlFor="organizationName"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Organization name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="organizationName"
                      required
                      minLength={2}
                      maxLength={150}
                      value={organizationName}
                      onChange={(event) => setOrganizationName(event.target.value)}
                      placeholder="e.g. Beyond Shelter"
                      className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="contactName"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Contact person's full name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contactName"
                      required
                      minLength={2}
                      maxLength={120}
                      value={contactName}
                      onChange={(event) => setContactName(event.target.value)}
                      placeholder="Your full name"
                      className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                    />
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="email"
                        className="mb-2 block text-sm font-semibold text-slate-700"
                      >
                        Business email <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="name@organization.com"
                        className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="phone"
                        className="mb-2 block text-sm font-semibold text-slate-700"
                      >
                        Phone number
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        maxLength={40}
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="Organization contact number"
                        className="h-12 w-full rounded-xl border border-slate-200 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="message"
                      className="mb-2 block text-sm font-semibold text-slate-700"
                    >
                      Tell us about your organization
                    </label>
                    <textarea
                      id="message"
                      rows={5}
                      maxLength={2000}
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      placeholder="Briefly describe your organization and how you plan to use PeaceDataCenter..."
                      className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#2447a8] focus:ring-4 focus:ring-blue-100"
                    />
                    <p className="mt-2 text-right text-xs text-slate-400">
                      {message.length}/2000 characters
                    </p>
                  </div>

                  <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                    <p className="text-sm font-semibold text-[#2447a8]">
                      What happens next?
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Your application enters a pending review queue. Approval
                      and workspace setup are handled by the PeaceDataCenter
                      platform administrator.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      loading ||
                      !organizationName.trim() ||
                      !contactName.trim() ||
                      !email.trim()
                    }
                    className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2447a8] px-5 text-sm font-semibold text-white transition hover:bg-[#19377f] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Submitting application..." : "Submit organization application"}
                  </button>
                </form>
              </>
            )}
          </div>
        </section>

        <p className="mt-7 text-center text-xs leading-6 text-slate-400">
          © {new Date().getFullYear()} PeaceDataCenter. Secure organization management.
        </p>
      </div>
    </main>
  );
}
