"use client";

import { useEffect, useState } from "react";

type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "email"
  | "phone"
  | "yes_no"
  | "select"
  | "multiselect"
  | "checkbox"
  | "currency"
  | "signature";

type FormField = {
  id: string;
  type: FieldType;
  label: string;
  helpText?: string;
  required: boolean;
  options?: string[];
};

type FormSection = {
  id: string;
  title: string;
  description?: string;
  fields: FormField[];
};

type FormDefinition = {
  schemaVersion: 1;
  title: string;
  description: string;
  sections: FormSection[];
};

type Submission = {
  id: string;
  status: "DRAFT" | "SUBMITTED" | "REVIEWED";
  data: Record<string, unknown>;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  form: {
    id: string;
    name: string;
    description: string | null;
  };
  formVersion: {
    id: string;
    version: number;
    definition: FormDefinition;
  };
  submittedBy: {
    id: string;
    name: string | null;
    email: string;
  } | null;
};

type Props = {
  slug: string;
  clientId: string;
  submissionId: string;
};

function displayAnswer(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

export default function ClientSubmissionEditor({
  slug,
  clientId,
  submissionId,
}: Props) {
  const endpoint =
    `/api/org/${encodeURIComponent(slug)}` +
    `/clients/${encodeURIComponent(clientId)}` +
    `/submissions/${encodeURIComponent(submissionId)}`;

  const [definition, setDefinition] = useState<FormDefinition | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [client, setClient] = useState<{
    firstName: string;
    lastName: string;
    clientReference: string;
  } | null>(null);

  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadSubmission() {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load this form.");
        }

        if (!cancelled) {
          setDefinition(result.definition as FormDefinition);
          setSubmission(result.submission as Submission);
          setClient(result.client);
          setAnswers(
            result.submission.data &&
              typeof result.submission.data === "object" &&
              !Array.isArray(result.submission.data)
              ? result.submission.data
              : {},
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load submission.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSubmission();

    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  function updateAnswer(fieldId: string, value: unknown) {
    setAnswers((current) => ({
      ...current,
      [fieldId]: value,
    }));
    setError("");
    setSuccess("");
  }

  async function saveDraft() {
    if (!submission || submission.status !== "DRAFT" || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: answers }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save this draft.");
      }

      setSubmission((current) =>
        current
          ? {
              ...current,
              data: result.submission.data,
              updatedAt: result.submission.updatedAt,
            }
          : current,
      );

      setSuccess("Your draft has been saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save draft.");
    } finally {
      setSaving(false);
    }
  }

  async function submitForm() {
    if (!submission || submission.status !== "DRAFT" || saving) return;

    const confirmed = window.confirm(
      "Submit this completed client form? Once submitted, it becomes read-only.",
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: answers }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to submit this form.");
      }

      setSubmission((current) =>
        current
          ? {
              ...current,
              status: result.submission.status,
              submittedAt: result.submission.submittedAt,
              updatedAt: result.submission.updatedAt,
              data: answers,
            }
          : current,
      );

      setPreview(true);
      setSuccess("Form submitted successfully. This record is now read-only.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit form.");
    } finally {
      setSaving(false);
    }
  }

  function renderField(field: FormField) {
    const value = answers[field.id];
    const inputClass =
      "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

    if (preview || submission?.status !== "DRAFT") {
      return (
        <div className="mt-2 min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800">
          {displayAnswer(value)}
        </div>
      );
    }

    switch (field.type) {
      case "textarea":
        return (
          <textarea
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            rows={4}
            className={inputClass}
            placeholder="Enter your answer"
          />
        );

      case "number":
        return (
          <input
            type="number"
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(event) =>
              updateAnswer(
                field.id,
                event.target.value === "" ? "" : Number(event.target.value),
              )
            }
            className={inputClass}
            placeholder="Enter a number"
          />
        );

      case "currency":
        return (
          <input
            type="number"
            min="0"
            step="0.01"
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(event) =>
              updateAnswer(
                field.id,
                event.target.value === "" ? "" : Number(event.target.value),
              )
            }
            className={inputClass}
            placeholder="Enter amount"
          />
        );

      case "date":
        return (
          <input
            type="date"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
          />
        );

      case "email":
        return (
          <input
            type="email"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
            placeholder="name@example.com"
          />
        );

      case "phone":
        return (
          <input
            type="tel"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
            placeholder="Enter phone number"
          />
        );

      case "yes_no":
        return (
          <select
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
          >
            <option value="">Select an answer</option>
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        );

      case "select":
        return (
          <select
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
          >
            <option value="">Select an option</option>
            {(field.options ?? []).filter(Boolean).map((option, index) => (
              <option key={`${option}-${index}`} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      case "multiselect": {
        const selected = Array.isArray(value)
          ? value.filter((item): item is string => typeof item === "string")
          : [];

        return (
          <div className="mt-3 space-y-3 rounded-xl border border-slate-200 p-4">
            {(field.options ?? []).filter(Boolean).map((option, index) => (
              <label
                key={`${option}-${index}`}
                className="flex cursor-pointer items-center gap-3 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(option)}
                  onChange={(event) =>
                    updateAnswer(
                      field.id,
                      event.target.checked
                        ? [...selected, option]
                        : selected.filter((item) => item !== option),
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                {option}
              </label>
            ))}
          </div>
        );
      }

      case "checkbox":
        return (
          <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={value === true}
              onChange={(event) =>
                updateAnswer(field.id, event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Yes, this applies
          </label>
        );

      case "signature":
        return (
          <div>
            <input
              type="text"
              value={typeof value === "string" ? value : ""}
              onChange={(event) => updateAnswer(field.id, event.target.value)}
              className={inputClass}
              placeholder="Type the signer's full name"
            />
            <p className="mt-2 text-xs text-amber-700">
              Typed-name placeholder only; this is not a verified digital signature.
            </p>
          </div>
        );

      default:
        return (
          <input
            type="text"
            value={typeof value === "string" ? value : ""}
            onChange={(event) => updateAnswer(field.id, event.target.value)}
            className={inputClass}
            placeholder="Enter your answer"
          />
        );
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-600">
          Loading client form...
        </p>
      </main>
    );
  }

  if (!definition || !submission || !client) {
    return (
      <main className="min-h-screen bg-slate-50 px-5 py-16">
        <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">
            Unable to open submission
          </h1>
          <p className="mt-3 text-sm text-red-700">
            {error || "This submission could not be loaded."}
          </p>
          <a
            href={`/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(clientId)}`}
            className="mt-6 inline-block text-sm font-semibold text-blue-700"
          >
            Back to client
          </a>
        </div>
      </main>
    );
  }

  const readOnly = submission.status !== "DRAFT";
  const isPreview = preview || readOnly;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <a
              href={`/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(clientId)}`}
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              ← Back to client profile
            </a>
            <p className="mt-1 text-xs text-slate-500">
              Client forms / Submission workspace
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setPreview((current) => !current)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {preview ? "Edit answers" : "Preview"}
                </button>
                <button
                  type="button"
                  onClick={saveDraft}
                  disabled={saving}
                  className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save draft"}
                </button>
                <button
                  type="button"
                  onClick={submitForm}
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {saving ? "Processing..." : "Submit form"}
                </button>
              </>
            )}

            {readOnly && (
              <span className="rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800">
                {submission.status}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-8">
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
                Client record
              </p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">
                {definition.title || submission.form.name}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {client.firstName} {client.lastName} · {client.clientReference}
              </p>
            </div>
            <div className="rounded-xl bg-slate-100 px-3 py-2 text-right">
              <p className="text-xs text-slate-500">Form version</p>
              <p className="font-bold text-slate-900">
                v{submission.formVersion.version}
              </p>
            </div>
          </div>

          {definition.description && (
            <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-6 text-slate-600">
              {definition.description}
            </p>
          )}

          {submission.submittedAt && (
            <p className="mt-3 text-xs text-slate-500">
              Submitted {new Date(submission.submittedAt).toLocaleString()}
            </p>
          )}
        </div>

        {error && (
          <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {isPreview && (
          <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {readOnly
              ? "This submission is finalized and can no longer be edited."
              : "Preview mode: review the answers before submitting. Select Edit answers to continue."}
          </div>
        )}

        <div className="space-y-6">
          {definition.sections.map((section, sectionIndex) => (
            <section
              key={section.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
            >
              <div className="mb-6 border-b border-slate-100 pb-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Section {sectionIndex + 1}
                </p>
                <h2 className="mt-2 text-lg font-bold text-slate-900">
                  {section.title}
                </h2>
                {section.description && (
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {section.description}
                  </p>
                )}
              </div>

              <div className="space-y-6">
                {section.fields.map((field) => (
                  <div key={field.id}>
                    <label className="block text-sm font-semibold text-slate-800">
                      {field.label}
                      {field.required && (
                        <span className="ml-1 text-red-600">*</span>
                      )}
                    </label>

                    {field.helpText && (
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {field.helpText}
                      </p>
                    )}

                    {renderField(field)}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        {!readOnly && !preview && (
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <p className="font-semibold text-slate-900">
                Your progress is saved when you save the draft.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                You can return to this draft later and continue where you stopped.
              </p>
            </div>
            <button
              type="button"
              onClick={saveDraft}
              disabled={saving}
              className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save draft"}
            </button>
          </div>
        )}

        {readOnly && (
          <div className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="font-semibold text-emerald-900">
              This client form has been submitted.
            </p>
            <p className="mt-1 text-sm text-emerald-800">
              The submitted answers are preserved as a read-only record.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
