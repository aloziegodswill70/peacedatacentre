"use client";

import { useEffect, useState } from "react";

type AssignedForm = {
  id: string;
  name: string;
  description: string | null;
  publishedVersion: {
    id: string;
    version: number;
  };
};

type Submission = {
  id: string;
  formId: string;
  status: "DRAFT" | "SUBMITTED" | "REVIEWED";
  canEdit: boolean;
  updatedAt: string;
  submittedAt: string | null;
  form: {
    name: string;
  };
  formVersion: {
    version: number;
  };
  submittedBy?: {
    name: string | null;
    email: string;
  } | null;
};

type Props = {
  slug: string;
  clientId: string;
};

export default function ClientFormsWorkspace({ slug, clientId }: Props) {
  const endpoint =
    `/api/org/${encodeURIComponent(slug)}` +
    `/clients/${encodeURIComponent(clientId)}/submissions`;

  const [forms, setForms] = useState<AssignedForm[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingForm, setStartingForm] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadWorkspace() {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load client forms.");
        }

        if (!cancelled) {
          setForms(Array.isArray(result.forms) ? result.forms : []);
          setSubmissions(
            Array.isArray(result.submissions) ? result.submissions : [],
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load client forms.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWorkspace();

    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  async function startForm(formId: string) {
    if (startingForm) return;

    setStartingForm(formId);
    setError("");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId }),
      });

      const result = await response.json();

      if (!response.ok || !result.submission?.id) {
        throw new Error(result.message || "Unable to start this form.");
      }

      window.location.assign(
        `/org/${encodeURIComponent(slug)}` +
          `/clients/${encodeURIComponent(clientId)}` +
          `/submissions/${encodeURIComponent(result.submission.id)}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start form.");
      setStartingForm("");
    }
  }

  const drafts = submissions.filter(
    (submission) => submission.status === "DRAFT",
  );

  const completed = submissions.filter(
    (submission) => submission.status !== "DRAFT",
  );

  function submissionUrl(id: string) {
    return (
      `/org/${encodeURIComponent(slug)}` +
      `/clients/${encodeURIComponent(clientId)}` +
      `/submissions/${encodeURIComponent(id)}`
    );
  }

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Client Forms Workspace
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Start assigned forms, continue saved drafts, and review submitted
            client records.
          </p>
        </div>

        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
          {forms.length} assigned {forms.length === 1 ? "form" : "forms"}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">Loading forms...</p>
      ) : (
        <>
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-800">
              Assigned published forms
            </h3>

            {forms.length === 0 ? (
              <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No forms assigned to this client
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  An organization manager can assign published forms from the
                  client profile.
                </p>
              </div>
            ) : (
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {forms.map((form) => (
                  <div
                    key={form.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold text-slate-900">
                          {form.name}
                        </h4>
                        {form.description && (
                          <p className="mt-1 text-sm leading-5 text-slate-500">
                            {form.description}
                          </p>
                        )}
                        <p className="mt-2 text-xs text-slate-400">
                          Published version {form.publishedVersion.version}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startForm(form.id)}
                      disabled={Boolean(startingForm)}
                      className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {startingForm === form.id
                        ? "Starting..."
                        : "Start new form"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-7">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800">
                Saved drafts
              </h3>
              <span className="text-xs text-slate-500">
                {drafts.length} {drafts.length === 1 ? "draft" : "drafts"}
              </span>
            </div>

            {drafts.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
                There are no accessible saved drafts for this client.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {drafts.map((submission) => (
                  <div
                    key={submission.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {submission.form.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Version {submission.formVersion.version} · Updated{" "}
                        {new Date(submission.updatedAt).toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {submission.submittedBy?.name || submission.submittedBy?.email
                          ? `Saved by ${submission.submittedBy.name || submission.submittedBy.email}`
                          : "Creator information unavailable"}
                      </p>
                    </div>

                    <a
                      href={submissionUrl(submission.id)}
                      className="rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      {submission.canEdit ? "Continue draft" : "View draft"}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-7">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-800">
                Submitted records
              </h3>
              <span className="text-xs text-slate-500">
                {completed.length} records
              </span>
            </div>

            {completed.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-500">
                Submitted client forms will appear here.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {completed.map((submission) => (
                  <div
                    key={submission.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        {submission.form.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Version {submission.formVersion.version} ·{" "}
                        {submission.status}
                        {submission.submittedAt
                          ? ` · ${new Date(submission.submittedAt).toLocaleString()}`
                          : ""}
                      </p>
                    </div>

                    <a
                      href={submissionUrl(submission.id)}
                      className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      View record
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
