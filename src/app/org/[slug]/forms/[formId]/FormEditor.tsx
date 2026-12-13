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
  helpText: string;
  required: boolean;
  options?: string[];
  columns?: FormTableColumn[];
};

type FormSection = {
  id: string;
  title: string;
  description: string;
  fields: FormField[];
};

type FormDefinition = {
  schemaVersion: 1;
  title: string;
  description: string;
  sections: FormSection[];
};

type Props = {
  slug: string;
  formId: string;
};

const fieldTypes: { value: FieldType; label: string }[] = [
  { value: "text", label: "Short text" },
  { value: "textarea", label: "Long text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "email", label: "Email address" },
  { value: "phone", label: "Phone number" },
  { value: "yes_no", label: "Yes / No" },
  { value: "select", label: "Single choice" },
  { value: "multiselect", label: "Multiple choice" },
  { value: "checkbox", label: "Checkbox" },
  { value: "currency", label: "Money / Currency" },
  { value: "signature", label: "Signature placeholder" },
  { value: "table", label: "Table / Repeating rows" },
];

function createId() {
  return globalThis.crypto.randomUUID();
}

function createField(): FormField {
  return {
    id: createId(),
    type: "text",
    label: "Untitled question",
    helpText: "",
    required: false,
  };
}

function createSection(): FormSection {
  return {
    id: createId(),
    title: "New section",
    description: "",
    fields: [],
  };
}

export default function FormEditor({ slug, formId }: Props) {
  const [definition, setDefinition] = useState<FormDefinition | null>(null);
  const [version, setVersion] = useState<number>(0);
  const [formStatus, setFormStatus] = useState("DRAFT");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [previewMode, setPreviewMode] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({});

  const endpoint = `/api/org/${encodeURIComponent(slug)}/forms/${encodeURIComponent(formId)}`;

  useEffect(() => {
    let cancelled = false;

    async function loadForm() {
      try {
        const response = await fetch(endpoint);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.message || "Unable to load this form.");
        }

        if (!cancelled) {
          setDefinition(result.version.definition as FormDefinition);
          setVersion(result.version.version);
          setFormStatus(result.form.status);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load form.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadForm();

    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  function updateDefinition(updates: Partial<FormDefinition>) {
    setDefinition((current) => current ? { ...current, ...updates } : current);
    setSuccess("");
  }

  function updateSection(sectionId: string, updates: Partial<FormSection>) {
    setDefinition((current) => {
      if (!current) return current;

      return {
        ...current,
        sections: current.sections.map((section) =>
          section.id === sectionId ? { ...section, ...updates } : section
        ),
      };
    });
    setSuccess("");
  }

  function updateField(
    sectionId: string,
    fieldId: string,
    updates: Partial<FormField>
  ) {
    setDefinition((current) => {
      if (!current) return current;

      return {
        ...current,
        sections: current.sections.map((section) =>
          section.id === sectionId
            ? {
                ...section,
                fields: section.fields.map((field) =>
                  field.id === fieldId ? { ...field, ...updates } : field
                ),
              }
            : section
        ),
      };
    });
    setSuccess("");
  }

  function addSection() {
    if (!definition || definition.sections.length >= 40) return;

    updateDefinition({
      sections: [...definition.sections, createSection()],
    });
  }

  function removeSection(sectionId: string) {
    if (!definition || definition.sections.length <= 1) {
      setError("A form must contain at least one section.");
      return;
    }

    updateDefinition({
      sections: definition.sections.filter((section) => section.id !== sectionId),
    });
    setError("");
  }

  function addField(sectionId: string) {
    if (!definition) return;

    const totalFields = definition.sections.reduce(
      (total, section) => total + section.fields.length,
      0
    );

    if (totalFields >= 100) {
      setError("A form cannot contain more than 100 fields.");
      return;
    }

    updateDefinition({
      sections: definition.sections.map((section) =>
        section.id === sectionId
          ? { ...section, fields: [...section.fields, createField()] }
          : section
      ),
    });
    setError("");
  }

  function removeField(sectionId: string, fieldId: string) {
    if (!definition) return;

    updateDefinition({
      sections: definition.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              fields: section.fields.filter((field) => field.id !== fieldId),
            }
          : section
      ),
    });
  }

  function changeFieldType(
    sectionId: string,
    fieldId: string,
    type: FieldType
  ) {
    updateField(sectionId, fieldId, {
      type,
      options:
        type === "select" || type === "multiselect"
          ? ["Option 1", "Option 2"]
          : undefined,
      columns:
        type === "table"
          ? [
              { id: createId(), label: "Column 1" },
              { id: createId(), label: "Column 2" },
            ]
          : undefined,
    });
  }

  async function saveDraft() {
    if (!definition) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ definition }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save draft.");
      }

      setVersion(result.version.version);
      setSuccess("Your form draft has been saved successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save draft.");
    } finally {
      setSaving(false);
    }
  }

  async function publishForm() {
    if (!definition || saving) return;

    const confirmed = window.confirm(
      "Publish this form? Staff will be able to use this published version when completing client forms."
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      // Save the latest editor contents before publishing.
      const saveResponse = await fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ definition }),
      });

      const saveResult = await saveResponse.json();

      if (!saveResponse.ok) {
        throw new Error(saveResult.message || "Unable to save the latest draft.");
      }

      setVersion(saveResult.version.version);

      // Publish the saved draft version.
      const publishResponse = await fetch(endpoint, {
        method: "POST",
      });

      const publishResult = await publishResponse.json();

      if (!publishResponse.ok) {
        throw new Error(publishResult.message || "Unable to publish this form.");
      }

      setVersion(publishResult.version.version);
      setFormStatus("PUBLISHED");
      setSuccess(`Form published successfully as version ${publishResult.version.version}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish this form.");
    } finally {
      setSaving(false);
    }
  }
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm font-medium text-slate-600">Loading form editor...</p>
      </main>
    );
  }

  if (!definition) {
    return (
      <main className="min-h-screen bg-slate-50 px-6 py-16">
        <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-white p-8">
          <h1 className="text-xl font-bold text-slate-900">Unable to open form</h1>
          <p className="mt-3 text-sm text-red-700">{error || "The form could not be loaded."}</p>
          <a href={`/org/${encodeURIComponent(slug)}/forms`} className="mt-6 inline-block text-sm font-semibold text-blue-700">
            Back to forms
          </a>
        </div>
      </main>
    );
  }

  const totalFields = definition.sections.reduce(
    (total, section) => total + section.fields.length,
    0
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <a
              href={`/org/${encodeURIComponent(slug)}/forms`}
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              ← All forms
            </a>
            <p className="mt-1 text-xs text-slate-500">Form builder / Editor</p>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">
              Version {version} · {formStatus}
            </span>
            <button
              type="button"
              onClick={() => setPreviewMode((current) => !current)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {previewMode ? "Back to editor" : "Preview form"}
            </button>
            <button
              type="button"
              onClick={saveDraft}
              disabled={saving}
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save draft"}
            </button>
            <button
              type="button"
              onClick={publishForm}
              disabled={saving || formStatus === "ARCHIVED"}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? "Processing..." : "Publish form"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-9">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
            Form design workspace
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Build your form
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Add sections and questions, then save your work as a draft.
          </p>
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

        {previewMode && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <div>
                <p className="text-sm font-bold text-blue-900">Form preview</p>
                <p className="mt-1 text-xs text-blue-700">
                  Test answers here are temporary and will not be saved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAnswers({})}
                className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                Clear test answers
              </button>
            </div>

            <section className="rounded-2xl border border-slate-200 border-t-4 border-t-blue-700 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
                Form preview
              </p>
              <h1 className="mt-3 text-2xl font-bold text-slate-900">
                {definition.title || "Untitled form"}
              </h1>
              {definition.description && (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {definition.description}
                </p>
              )}
              <p className="mt-4 text-xs text-slate-500">
                Fields marked with * are required.
              </p>
            </section>

            {definition.sections.map((section, sectionIndex) => (
              <section
                key={section.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Section {sectionIndex + 1}
                </p>
                <h2 className="mt-2 text-lg font-bold text-slate-900">
                  {section.title || "Untitled section"}
                </h2>

                {section.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                    {section.description}
                  </p>
                )}

                <div className="mt-6 space-y-6">
                  {section.fields.map((field) => {
                    const answer = previewAnswers[field.id] ?? "";

                    return (
                      <div key={field.id}>
                        <label className="block text-sm font-semibold text-slate-800">
                          {field.label || "Untitled question"}
                          {field.required && (
                            <span className="ml-1 text-red-600">*</span>
                          )}
                        </label>

                        {field.helpText && (
                          <p className="mt-1 text-xs text-slate-500">
                            {field.helpText}
                          </p>
                        )}

                        <div className="mt-3">
                          {field.type === "textarea" ? (
                            <textarea
                              value={typeof answer === "string" ? answer : ""}
                              onChange={(event) =>
                                setPreviewAnswers((current) => ({
                                  ...current,
                                  [field.id]: event.target.value,
                                }))
                              }
                              rows={4}
                              className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                              placeholder="Enter your answer..."
                            />
                          ) : field.type === "yes_no" ? (
                            <div className="flex flex-wrap gap-5">
                              {["Yes", "No"].map((option) => (
                                <label key={option} className="flex items-center gap-2 text-sm text-slate-700">
                                  <input
                                    type="radio"
                                    name={`preview-${field.id}`}
                                    checked={answer === option}
                                    onChange={() =>
                                      setPreviewAnswers((current) => ({
                                        ...current,
                                        [field.id]: option,
                                      }))
                                    }
                                    className="h-4 w-4"
                                  />
                                  {option}
                                </label>
                              ))}
                            </div>
                          ) : field.type === "select" ? (
                            <select
                              value={typeof answer === "string" ? answer : ""}
                              onChange={(event) =>
                                setPreviewAnswers((current) => ({
                                  ...current,
                                  [field.id]: event.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-600"
                            >
                              <option value="">Choose an option</option>
                              {(field.options ?? []).filter((option) => option.trim()).map((option, index) => (
                                <option key={`${option}-${index}`} value={option}>
                                  {option}
                                </option>
                              ))}
                            </select>
                          ) : field.type === "multiselect" ? (
                            <div className="space-y-3">
                              {(field.options ?? []).filter((option) => option.trim()).map((option, index) => {
                                const selected = Array.isArray(answer) ? answer : [];

                                return (
                                  <label key={`${option}-${index}`} className="flex items-center gap-2 text-sm text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={selected.includes(option)}
                                      onChange={(event) =>
                                        setPreviewAnswers((current) => {
                                          const existing = Array.isArray(current[field.id])
                                            ? current[field.id] as string[]
                                            : [];

                                          return {
                                            ...current,
                                            [field.id]: event.target.checked
                                              ? [...existing, option]
                                              : existing.filter((item) => item !== option),
                                          };
                                        })
                                      }
                                      className="h-4 w-4 rounded"
                                    />
                                    {option}
                                  </label>
                                );
                              })}
                            </div>
                          ) : field.type === "checkbox" ? (
                            <label className="flex items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                checked={answer === true}
                                onChange={(event) =>
                                  setPreviewAnswers((current) => ({
                                    ...current,
                                    [field.id]: event.target.checked,
                                  }))
                                }
                                className="h-4 w-4 rounded"
                              />
                              Yes, I confirm
                            </label>
                          ) : field.type === "table" ? (
                            (() => {
                              const columns = field.columns ?? [];
                              const rows = Array.isArray(answer)
                                ? answer as Record<string, string>[]
                                : [];

                              return (
                                <div className="space-y-3">
                                  <div className="overflow-x-auto rounded-xl border border-slate-200">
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
                                                  value={typeof row?.[column.id] === "string" ? row[column.id] : ""}
                                                  onChange={(event) =>
                                                    setPreviewAnswers((current) => {
                                                      const currentRows = Array.isArray(current[field.id])
                                                        ? current[field.id] as Record<string, string>[]
                                                        : [];

                                                      return {
                                                        ...current,
                                                        [field.id]: currentRows.map((item, index) =>
                                                          index === rowIndex
                                                            ? { ...item, [column.id]: event.target.value }
                                                            : item
                                                        ),
                                                      };
                                                    })
                                                  }
                                                  className="w-full min-w-24 rounded-lg border border-slate-200 px-2 py-2 outline-none focus:border-blue-600"
                                                  placeholder={column.label}
                                                />
                                              </td>
                                            ))}
                                            <td className="border-b border-slate-100 px-2 py-2">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setPreviewAnswers((current) => ({
                                                    ...current,
                                                    [field.id]: (
                                                      Array.isArray(current[field.id])
                                                        ? current[field.id] as Record<string, string>[]
                                                        : []
                                                    ).filter((_, index) => index !== rowIndex),
                                                  }))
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
                                      setPreviewAnswers((current) => ({
                                        ...current,
                                        [field.id]: [
                                          ...(Array.isArray(current[field.id])
                                            ? current[field.id] as Record<string, string>[]
                                            : []),
                                          Object.fromEntries(columns.map((column) => [column.id, ""])),
                                        ],
                                      }))
                                    }
                                    className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                  >
                                    + Add row
                                  </button>
                                </div>
                              );
                            })()
                          ) : (
                            <input
                              type={
                                field.type === "number" || field.type === "currency"
                                  ? "number"
                                  : field.type === "date"
                                    ? "date"
                                    : field.type === "email"
                                      ? "email"
                                      : field.type === "phone"
                                        ? "tel"
                                        : "text"
                              }
                              value={typeof answer === "string" ? answer : ""}
                              onChange={(event) =>
                                setPreviewAnswers((current) => ({
                                  ...current,
                                  [field.id]: event.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                              placeholder={
                                field.type === "signature"
                                  ? "Type your full name as a signature"
                                  : "Enter your answer..."
                              }
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {section.fields.length === 0 && (
                    <p className="text-sm text-slate-400">
                      No questions have been added to this section.
                    </p>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

        {!previewMode && (
          <>        <section className="rounded-2xl border border-slate-200 border-t-4 border-t-blue-700 bg-white p-6 shadow-sm">
          <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">
            Form title
          </label>
          <input
            value={definition.title}
            onChange={(event) => updateDefinition({ title: event.target.value })}
            maxLength={120}
            className="mt-3 w-full border-0 border-b border-slate-200 px-0 py-3 text-2xl font-bold text-slate-900 outline-none focus:border-blue-600"
            placeholder="Enter form title"
          />

          <label className="mt-6 block text-xs font-bold uppercase tracking-wide text-slate-500">
            Form description
          </label>
          <textarea
            value={definition.description}
            onChange={(event) => updateDefinition({ description: event.target.value })}
            maxLength={1000}
            rows={3}
            className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            placeholder="Explain the purpose of this form..."
          />
        </section>

        <div className="my-6 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-900">Form sections</h2>
            <p className="mt-1 text-xs text-slate-500">
              {definition.sections.length} sections · {totalFields} questions
            </p>
          </div>
          <button
            type="button"
            onClick={addSection}
            disabled={definition.sections.length >= 40}
            className="rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            + Add section
          </button>
        </div>

        <div className="space-y-6">
          {definition.sections.map((section, sectionIndex) => (
            <section
              key={section.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Section {sectionIndex + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeSection(section.id)}
                  className="text-xs font-semibold text-red-600 hover:text-red-800"
                >
                  Remove section
                </button>
              </div>

              <input
                value={section.title}
                onChange={(event) => updateSection(section.id, { title: event.target.value })}
                maxLength={120}
                placeholder="Section title"
                className="w-full border-0 border-b border-slate-200 px-0 py-2 text-lg font-bold text-slate-900 outline-none focus:border-blue-600"
              />

              <textarea
                value={section.description}
                onChange={(event) => updateSection(section.id, { description: event.target.value })}
                maxLength={500}
                rows={2}
                placeholder="Section instructions or description (optional)"
                className="mt-3 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
              />

              <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="w-14 border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase text-slate-500">#</th>
                        <th className="min-w-[230px] border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase text-slate-500">Question label</th>
                        <th className="w-48 border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase text-slate-500">Answer type</th>
                        <th className="min-w-[210px] border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase text-slate-500">Help text</th>
                        <th className="w-28 border-b border-slate-200 px-3 py-3 text-center text-xs font-bold uppercase text-slate-500">Required</th>
                        <th className="w-48 border-b border-slate-200 px-3 py-3 text-xs font-bold uppercase text-slate-500">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 bg-white">
                      {section.fields.map((field, fieldIndex) => (
                        <tr key={field.id} className="align-top hover:bg-slate-50">
                          <td className="px-3 py-3 font-semibold text-slate-400">
                            {fieldIndex + 1}
                          </td>

                          <td className="px-3 py-3">
                            <input
                              value={field.label}
                              onChange={(event) =>
                                updateField(section.id, field.id, {
                                  label: event.target.value,
                                })
                              }
                              maxLength={160}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600"
                              placeholder="Enter question"
                            />
                          </td>

                          <td className="px-3 py-3">
                            <select
                              value={field.type}
                              onChange={(event) =>
                                changeFieldType(
                                  section.id,
                                  field.id,
                                  event.target.value as FieldType
                                )
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600"
                            >
                              {fieldTypes.map((type) => (
                                <option key={type.value} value={type.value}>
                                  {type.label}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="px-3 py-3">
                            <input
                              value={field.helpText}
                              onChange={(event) =>
                                updateField(section.id, field.id, {
                                  helpText: event.target.value,
                                })
                              }
                              maxLength={500}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-600"
                              placeholder="Optional instructions"
                            />
                          </td>

                          <td className="px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(event) =>
                                updateField(section.id, field.id, {
                                  required: event.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded border-slate-300 text-blue-700"
                              aria-label={`Make ${field.label || "question"} required`}
                            />
                          </td>

                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setDefinition((current) => {
                                    if (!current) return current;

                                    return {
                                      ...current,
                                      sections: current.sections.map((item) => {
                                        if (item.id !== section.id) return item;

                                        const fields = [...item.fields];
                                        if (fieldIndex <= 0) return item;

                                        [fields[fieldIndex - 1], fields[fieldIndex]] =
                                          [fields[fieldIndex], fields[fieldIndex - 1]];

                                        return { ...item, fields };
                                      }),
                                    };
                                  })
                                }
                                disabled={fieldIndex === 0}
                                className="rounded-md border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                title="Move question up"
                                aria-label="Move question up"
                              >
                                ↑
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setDefinition((current) => {
                                    if (!current) return current;

                                    return {
                                      ...current,
                                      sections: current.sections.map((item) => {
                                        if (item.id !== section.id) return item;

                                        const fields = [...item.fields];
                                        if (fieldIndex >= fields.length - 1) return item;

                                        [fields[fieldIndex], fields[fieldIndex + 1]] =
                                          [fields[fieldIndex + 1], fields[fieldIndex]];

                                        return { ...item, fields };
                                      }),
                                    };
                                  })
                                }
                                disabled={fieldIndex === section.fields.length - 1}
                                className="rounded-md border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                title="Move question down"
                                aria-label="Move question down"
                              >
                                ↓
                              </button>

                              <details className="min-w-[100px]">
                                <summary className="cursor-pointer list-none rounded-md border border-blue-200 px-2 py-1.5 text-center text-xs font-semibold text-blue-700 hover:bg-blue-50">
                                  Settings
                                </summary>

                                <div className="mt-2 w-72 max-w-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                                  {(field.type === "select" || field.type === "multiselect") && (
                                    <div>
                                      <label className="block text-xs font-semibold text-slate-700">
                                        Answer options (one per line)
                                      </label>
                                      <textarea
                                        value={(field.options ?? []).join("\n")}
                                        onChange={(event) =>
                                          updateField(section.id, field.id, {
                                            options: event.target.value.split("\n").slice(0, 50),
                                          })
                                        }
                                        rows={5}
                                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                                        placeholder={"Option 1\nOption 2"}
                                      />
                                    </div>
                                  )}

                                  {field.type === "table" && (
                                    <div>
                                      <p className="text-xs font-semibold text-slate-700">
                                        Table columns
                                      </p>

                                      <div className="mt-3 space-y-2">
                                        {(field.columns ?? []).map((column, columnIndex) => (
                                          <div key={column.id} className="flex items-center gap-2">
                                            <input
                                              value={column.label}
                                              onChange={(event) =>
                                                updateField(section.id, field.id, {
                                                  columns: (field.columns ?? []).map((item) =>
                                                    item.id === column.id
                                                      ? { ...item, label: event.target.value }
                                                      : item
                                                  ),
                                                })
                                              }
                                              maxLength={100}
                                              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-blue-600"
                                              placeholder={`Column ${columnIndex + 1}`}
                                            />

                                            <button
                                              type="button"
                                              onClick={() =>
                                                updateField(section.id, field.id, {
                                                  columns: (field.columns ?? []).filter(
                                                    (item) => item.id !== column.id
                                                  ),
                                                })
                                              }
                                              disabled={(field.columns ?? []).length <= 1}
                                              className="text-xs font-semibold text-red-600 disabled:opacity-30"
                                            >
                                              Remove
                                            </button>
                                          </div>
                                        ))}
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          const columns = field.columns ?? [];
                                          if (columns.length >= 8) return;

                                          updateField(section.id, field.id, {
                                            columns: [
                                              ...columns,
                                              {
                                                id: createId(),
                                                label: `Column ${columns.length + 1}`,
                                              },
                                            ],
                                          });
                                        }}
                                        disabled={(field.columns ?? []).length >= 8}
                                        className="mt-3 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 disabled:opacity-40"
                                      >
                                        + Add column
                                      </button>

                                      <p className="mt-2 text-xs text-slate-500">
                                        Configure between 1 and 8 columns.
                                      </p>
                                    </div>
                                  )}

                                  {field.type !== "select" &&
                                    field.type !== "multiselect" &&
                                    field.type !== "table" && (
                                      <p className="text-xs text-slate-500">
                                        No additional settings are required for this field type.
                                      </p>
                                    )}
                                </div>
                              </details>

                              <button
                                type="button"
                                onClick={() => removeField(section.id, field.id)}
                                className="rounded-md border border-red-200 px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {section.fields.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                            No questions added yet. Use Add question below.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs text-slate-500">
                    Edit questions directly in the rows. Use Settings for dropdown options and table columns. Use the arrows to reorder questions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => addField(section.id)}
                disabled={totalFields >= 100}
                className="mt-5 w-full rounded-xl border border-dashed border-blue-300 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              >
                + Add question
              </button>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <p className="font-semibold text-slate-900">Ready to save?</p>
            <p className="mt-1 text-xs text-slate-500">
              Your changes remain a draft until you publish the form.
            </p>
          </div>
          <button
            type="button"
            onClick={saveDraft}
            disabled={saving}
            className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save draft"}
          </button>
        </div>
          </>
        )}
      </div>
    </main>
  );
}


