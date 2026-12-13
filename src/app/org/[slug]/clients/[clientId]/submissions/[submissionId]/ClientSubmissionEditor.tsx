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
  | "signature"
  | "table";

type FormTableColumn = {
  id: string;
  label: string;
};

type FormField = {
  id: string;
  type: FieldType;
  label: string;
  helpText?: string;
  required: boolean;
  options?: string[];
  columns?: FormTableColumn[];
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

type SupportingDocument = {
  id: string;
  displayName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  formSubmissionId: string | null;
  createdAt: string;
  category: {
    id: string;
    name: string;
  } | null;
  uploadedBy: {
    id: string;
    name: string | null;
    email: string | null;
  };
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

  const documentsEndpoint =
    `/api/org/${encodeURIComponent(slug)}` +
    `/clients/${encodeURIComponent(clientId)}/documents`;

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
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [supportingDocuments, setSupportingDocuments] =
    useState<SupportingDocument[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState("");
  const [documentUploading, setDocumentUploading] = useState(false);
  const [documentName, setDocumentName] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentCategories, setDocumentCategories] = useState<
    { id: string; name: string }[]
  >([]);
  const [documentCategoryId, setDocumentCategoryId] = useState("");
  const [documentNotice, setDocumentNotice] = useState("");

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
          setCanEdit(result.canEdit === true);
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

  async function loadSupportingDocuments() {
    setDocumentsLoading(true);
    setDocumentsError("");

    try {
      const categoriesEndpoint =
        `/api/org/${encodeURIComponent(slug)}/document-categories`;

      const [response, categoryResponse] = await Promise.all([
        fetch(documentsEndpoint, { cache: "no-store" }),
        fetch(categoriesEndpoint, { cache: "no-store" }),
      ]);

      const [result, categoryResult] = await Promise.all([
        response.json(),
        categoryResponse.json(),
      ]);

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load supporting documents.",
        );
      }

      if (!categoryResponse.ok) {
        throw new Error(
          categoryResult.message || "Unable to load document categories.",
        );
      }

      setSupportingDocuments(
        Array.isArray(result.documents) ? result.documents : [],
      );
      setDocumentCategories(
        Array.isArray(categoryResult.categories)
          ? categoryResult.categories
          : [],
      );
    } catch (err) {
      setDocumentsError(
        err instanceof Error
          ? err.message
          : "Unable to load supporting documents.",
      );
    } finally {
      setDocumentsLoading(false);
    }
  }

  useEffect(() => {
    void loadSupportingDocuments();
  }, [documentsEndpoint]);

  function formatDocumentSize(value: string) {
    const bytes = Number(value);

    if (!Number.isFinite(bytes)) return "Unknown size";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function uploadSupportingDocument(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (
      !submission ||
      !canEdit ||
      submission.status !== "DRAFT" ||
      documentUploading
    ) {
      return;
    }

    if (!documentName.trim()) {
      setDocumentsError("Enter a name for this supporting document.");
      return;
    }

    if (!documentFile) {
      setDocumentsError("Select a file before uploading.");
      return;
    }

    if (documentFile.size > 10 * 1024 * 1024) {
      setDocumentsError("The maximum file size is 10 MB.");
      return;
    }

    setDocumentUploading(true);
    setDocumentsError("");
    setDocumentNotice("");

    try {
      const formData = new FormData();
      formData.append("file", documentFile);
      formData.append("displayName", documentName.trim());
      formData.append("submissionId", submission.id);

      if (documentCategoryId) {
        formData.append("categoryId", documentCategoryId);
      }

      const response = await fetch(documentsEndpoint, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to upload supporting document.",
        );
      }

      setDocumentName("");
      setDocumentFile(null);
      setDocumentCategoryId("");
      setDocumentNotice("Supporting document uploaded successfully.");

      await loadSupportingDocuments();
    } catch (err) {
      setDocumentsError(
        err instanceof Error
          ? err.message
          : "Unable to upload supporting document.",
      );
    } finally {
      setDocumentUploading(false);
    }
  }

  function updateAnswer(fieldId: string, value: unknown) {
    setAnswers((current) => ({
      ...current,
      [fieldId]: value,
    }));
    setError("");
    setSuccess("");
  }

  async function saveDraft() {
    if (!submission || !canEdit || submission.status !== "DRAFT" || saving) return;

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
    if (!submission || !canEdit || submission.status !== "DRAFT" || saving) return;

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

    if (preview || !canEdit || submission?.status !== "DRAFT") {
      if (field.type === "table") {
        const columns = field.columns ?? [];
        const rows = Array.isArray(value)
          ? value as Record<string, unknown>[]
          : [];

        return (
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[420px] border-collapse text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {columns.map((column) => (
                    <th
                      key={column.id}
                      className="border-b border-slate-200 px-3 py-3 font-semibold text-slate-700"
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className="border-b border-slate-100 px-3 py-3 text-slate-700"
                      >
                        {displayAnswer(row?.[column.id])}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={Math.max(columns.length, 1)}
                      className="px-3 py-5 text-center text-sm text-slate-400"
                    >
                      No rows recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        );
      }

      return (
        <div className="mt-2 min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-800">
          {displayAnswer(value)}
        </div>
      );
    }

    switch (field.type) {
      case "table": {
        const columns = field.columns ?? [];
        const rows = Array.isArray(value)
          ? value as Record<string, unknown>[]
          : [];

        return (
          <div className="mt-2 space-y-3">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column.id}
                        className="border-b border-slate-200 px-3 py-3 font-semibold text-slate-700"
                      >
                        {column.label}
                      </th>
                    ))}
                    <th className="w-20 border-b border-slate-200 px-3 py-3">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {columns.map((column) => (
                        <td
                          key={column.id}
                          className="border-b border-slate-100 p-2"
                        >
                          <input
                            value={
                              typeof row?.[column.id] === "string"
                                ? row[column.id] as string
                                : row?.[column.id] === null || row?.[column.id] === undefined
                                  ? ""
                                  : String(row[column.id])
                            }
                            onChange={(event) =>
                              updateAnswer(
                                field.id,
                                rows.map((item, index) =>
                                  index === rowIndex
                                    ? { ...item, [column.id]: event.target.value }
                                    : item
                                )
                              )
                            }
                            className="w-full min-w-24 rounded-lg border border-slate-200 px-2 py-2 text-sm outline-none focus:border-blue-600"
                            placeholder={column.label}
                          />
                        </td>
                      ))}
                      <td className="border-b border-slate-100 px-2 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateAnswer(
                              field.id,
                              rows.filter((_, index) => index !== rowIndex)
                            )
                          }
                          className="text-xs font-semibold text-red-600 hover:text-red-800"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={Math.max(columns.length + 1, 1)}
                        className="px-3 py-5 text-center text-sm text-slate-400"
                      >
                        No rows added yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={() =>
                updateAnswer(field.id, [
                  ...rows,
                  Object.fromEntries(columns.map((column) => [column.id, ""])),
                ])
              }
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              + Add row
            </button>
          </div>
        );
      }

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

  const readOnly = submission.status !== "DRAFT" || !canEdit;
  const isPreview = preview || readOnly;

  const submissionDocuments = supportingDocuments.filter(
    (document) => document.formSubmissionId === submission.id,
  );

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
              ? submission.status === "DRAFT"
                ? `This draft was saved by ${submission.submittedBy?.name || submission.submittedBy?.email || "another team member"}. You can view it, but only its creator can edit or submit it.`
                : "This submission is finalized and can no longer be edited."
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

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Supporting documents
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Attach documents relevant to this particular form submission.
              These documents will also appear in the client's Documents area.
            </p>
          </div>

          {!readOnly && !preview && (
            <form
              onSubmit={uploadSupportingDocument}
              className="mt-5 space-y-4 rounded-xl bg-slate-50 p-4"
            >
              <div>
                <label
                  htmlFor="supporting-document-name"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Document name
                </label>
                <input
                  id="supporting-document-name"
                  type="text"
                  maxLength={120}
                  value={documentName}
                  onChange={(event) => setDocumentName(event.target.value)}
                  placeholder="e.g. Proof of identity"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="supporting-document-category"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Document category
                </label>
                <select
                  id="supporting-document-category"
                  value={documentCategoryId}
                  onChange={(event) =>
                    setDocumentCategoryId(event.target.value)
                  }
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Uncategorised</option>
                  {documentCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="supporting-document-file"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Select document
                </label>
                <input
                  id="supporting-document-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const selectedFile = event.target.files?.[0] ?? null;

                    if (selectedFile && selectedFile.size > 10 * 1024 * 1024) {
                      setDocumentFile(null);
                      setDocumentsError("The maximum file size is 10 MB.");
                      event.target.value = "";
                      return;
                    }

                    setDocumentFile(selectedFile);
                    setDocumentsError("");
                    setDocumentNotice("");
                  }}
                  className="mt-2 block w-full text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                />
                <p className="mt-2 text-xs text-slate-500">
                  PDF, JPG, PNG or WEBP. Maximum file size: 10 MB.
                </p>
              </div>

              {documentFile && (
                <p className="break-all text-xs text-slate-500">
                  Selected: {documentFile.name} ·{" "}
                  {formatDocumentSize(String(documentFile.size))}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  documentUploading ||
                  !documentFile ||
                  !documentName.trim()
                }
                className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {documentUploading ? "Uploading document..." : "Upload supporting document"}
              </button>
            </form>
          )}

          {documentsError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {documentsError}
            </div>
          )}

          {documentNotice && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            >
              {documentNotice}
            </div>
          )}

          <div className="mt-5">
            <h3 className="text-sm font-semibold text-slate-800">
              Documents attached to this submission
            </h3>

            {documentsLoading ? (
              <p className="mt-4 text-sm text-slate-500">
                Loading supporting documents...
              </p>
            ) : submissionDocuments.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                No supporting documents have been attached to this submission.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {submissionDocuments.map((document) => {
                  const documentEndpoint =
                    `${documentsEndpoint}/${encodeURIComponent(document.id)}`;

                  return (
                    <div
                      key={document.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-900">
                          {document.displayName}
                        </p>
                        <p className="mt-1 break-all text-xs text-slate-500">
                          {document.originalName}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {document.mimeType} ·{" "}
                          {formatDocumentSize(document.sizeBytes)}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Category: {document.category?.name || "Uncategorised"}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Uploaded by{" "}
                          {document.uploadedBy.name ||
                            document.uploadedBy.email ||
                            "Unknown"}
                          {" · "}
                          {new Date(document.createdAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        <a
                          href={documentEndpoint}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Preview
                        </a>
                        <a
                          href={`${documentEndpoint}?download=1`}
                          className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          Download
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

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
              {submission.status === "DRAFT"
                ? "This draft is view-only for your account."
                : "This client form has been submitted."}
            </p>
            <p className="mt-1 text-sm text-emerald-800">
              {submission.status === "DRAFT"
                ? `Saved by ${submission.submittedBy?.name || submission.submittedBy?.email || "another team member"}. Only the person who created this draft can edit, save, or submit it.`
                : "The submitted answers are preserved as a read-only record."}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

