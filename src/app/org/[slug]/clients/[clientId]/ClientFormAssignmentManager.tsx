"use client";

import { useCallback, useEffect, useState } from "react";

type FormItem = {
  id: string;
  name: string;
  description: string | null;
  publishedVersion?: {
    id: string;
    version: number;
    publishedAt: string | null;
  } | null;
};

type AssignedForm = {
  id: string;
  assignedAt: string;
  assignedBy: string;
  form: FormItem & {
    status: string;
  };
};

type AssignmentResponse = {
  client: {
    id: string;
    firstName: string;
    lastName: string;
    clientReference: string;
  };
  assignments: AssignedForm[];
  availableForms: FormItem[];
  message?: string;
};

type Props = {
  slug: string;
  clientId: string;
};

export default function ClientFormAssignmentManager({
  slug,
  clientId,
}: Props) {
  const endpoint = `/api/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(clientId)}/form-assignments`;

  const [assignments, setAssignments] = useState<AssignedForm[]>([]);
  const [availableForms, setAvailableForms] = useState<FormItem[]>([]);
  const [selectedFormId, setSelectedFormId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
      });

      const result = (await response.json()) as AssignmentResponse;

      if (!response.ok) {
        throw new Error(result.message || "Unable to load assigned forms.");
      }

      setAssignments(result.assignments || []);
      setAvailableForms(result.availableForms || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load assigned forms.",
      );
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  async function assignForm() {
    if (!selectedFormId || busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId: selectedFormId }),
      });

      const result = (await response.json()) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(result.message || "Unable to assign this form.");
      }

      setSelectedFormId("");
      setNotice(result.message || "Form assigned successfully.");
      await loadAssignments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to assign this form.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function removeAssignment(formId: string, formName: string) {
    if (busy) return;

    const confirmed = window.confirm(
      `Remove "${formName}" from this client's assigned forms? Existing drafts and submissions will be preserved.`,
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId }),
      });

      const result = (await response.json()) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(result.message || "Unable to remove this assignment.");
      }

      setNotice(result.message || "Form assignment removed.");
      await loadAssignments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove this assignment.",
      );
    } finally {
      setBusy(false);
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Forms assigned to this client
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose which published organization forms staff can complete for
            this client.
          </p>
        </div>

        <span className="w-fit rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          {assignments.length} assigned
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label
          htmlFor="client-form-selection"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Assign a published form
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <select
            id="client-form-selection"
            value={selectedFormId}
            onChange={(event) => setSelectedFormId(event.target.value)}
            disabled={loading || busy || availableForms.length === 0}
            className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            <option value="">Select an available form</option>
            {availableForms.map((form) => (
              <option key={form.id} value={form.id}>
                {form.name}
                {form.publishedVersion
                  ? ` (v${form.publishedVersion.version})`
                  : ""}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={assignForm}
            disabled={!selectedFormId || busy || loading}
            className="min-h-11 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Please wait..." : "Assign form"}
          </button>
        </div>

        {!loading && availableForms.length === 0 && (
          <p className="mt-2 text-xs text-slate-500">
            No additional published forms are available. Publish a form in the
            organization Forms area before assigning it here.
          </p>
        )}
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-800">
          Assigned forms
        </h3>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">
            Loading assigned forms...
          </p>
        ) : assignments.length === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center">
            <p className="font-semibold text-slate-700">
              No forms assigned yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Assign a published form above to make it available in this
              client's workspace.
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {assignment.form.name}
                  </p>

                  {assignment.form.description && (
                    <p className="mt-1 text-sm text-slate-500">
                      {assignment.form.description}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-slate-400">
                    {assignment.form.status === "PUBLISHED"
                      ? "Published"
                      : assignment.form.status}
                    {assignment.form.publishedVersion?.version
                      ? ` · v${assignment.form.publishedVersion.version}`
                      : ""}
                    {" · Assigned "}
                    {formatDate(assignment.assignedAt)}
                    {" · By "}
                    {assignment.assignedBy}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    removeAssignment(
                      assignment.form.id,
                      assignment.form.name,
                    )
                  }
                  disabled={busy}
                  className="w-fit rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

