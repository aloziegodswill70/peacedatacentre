"use client";

import { useMemo, useState } from "react";
import {
  beyondShelterTemplateCatalogue,
  type TemplateCatalogItem,
} from "@/lib/forms/beyond-shelter-templates";

type FormItem = {
  id: string;
  name: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  _count: {
    versions: number;
    submissions: number;
  };
};

type TemplateItem = TemplateCatalogItem;

type Props = {
  slug: string;
  organizationName: string;
  initialForms: FormItem[];
};

const templates: TemplateItem[] = beyondShelterTemplateCatalogue;

const accentStyles: Record<string, string> = {
  rose: "bg-rose-50 text-rose-700 ring-rose-100",
  orange: "bg-orange-50 text-orange-700 ring-orange-100",
  blue: "bg-blue-50 text-blue-700 ring-blue-100",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  teal: "bg-teal-50 text-teal-700 ring-teal-100",
  cyan: "bg-cyan-50 text-cyan-700 ring-cyan-100",
};

export default function FormsManager({
  slug,
  organizationName,
  initialForms,
}: Props) {
  const [forms, setForms] = useState(initialForms);
  const [activeTab, setActiveTab] = useState<"templates" | "forms">("templates");
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateItem | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All templates");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const categories = [
    "All templates",
    ...Array.from(new Set(templates.map((template) => template.category))),
  ];

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLowerCase();

    return templates.filter((template) => {
      const matchesCategory =
        category === "All templates" || template.category === category;

      const matchesSearch =
        !query ||
        template.name.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query) ||
        template.category.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [search, category]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (name.trim().length < 3) {
      setError("Enter a form name containing at least 3 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `/api/org/${encodeURIComponent(slug)}/forms`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to create form.");
      }

      const newForm: FormItem = {
        ...result.form,
        createdAt: result.form.createdAt,
        updatedAt: result.form.updatedAt,
        _count: {
          versions: 0,
          submissions: 0,
        },
      };

      setForms((current) => [newForm, ...current]);
      setName("");
      setDescription("");
      setShowCreate(false);
      setActiveTab("forms");
      setSuccess("Your custom form has been created as a draft.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleUseTemplate() {
    if (!selectedTemplate) return;

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(
        `/api/org/${encodeURIComponent(slug)}/forms`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            templateId: selectedTemplate.id,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to add template.");
      }

      const newForm: FormItem = {
        ...result.form,
        _count: {
          versions: 1,
          submissions: 0,
        },
      };

      setForms((current) => [newForm, ...current]);
      setSelectedTemplate(null);
      setActiveTab("forms");

      window.location.assign(
        `/org/${encodeURIComponent(slug)}/forms/${encodeURIComponent(result.form.id)}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add template."
      );
    } finally {
      setLoading(false);
    }
  }
  const statusStyles: Record<FormItem["status"], string> = {
    DRAFT: "bg-amber-50 text-amber-700",
    PUBLISHED: "bg-emerald-50 text-emerald-700",
    ARCHIVED: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
              Organisation workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Forms &amp; Templates
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Create, organise and manage the forms used by {organizationName}.
              Start with a template or build your own form.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowCreate((value) => !value);
              setError("");
              setSuccess("");
            }}
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            {showCreate ? "Close form" : "+ Create custom form"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        {showCreate && (
          <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="max-w-2xl">
              <h2 className="text-lg font-bold text-slate-900">
                Create a custom form
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Create a blank draft and add your own sections and questions in
                the form editor.
              </p>
            </div>

            <form onSubmit={handleCreate} className="mt-6 max-w-2xl space-y-5">
              <div>
                <label
                  htmlFor="form-name"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Form name
                </label>
                <input
                  id="form-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={3}
                  maxLength={120}
                  placeholder="e.g. Initial Client Assessment"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="form-description"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Description <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="form-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Describe what this form will be used for..."
                  className="w-full resize-y rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Creating..." : "Create blank draft"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  disabled={loading}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <div className="mt-8 border-b border-slate-200">
          <nav className="-mb-px flex gap-7" aria-label="Forms navigation">
            <button
              type="button"
              onClick={() => setActiveTab("templates")}
              className={`border-b-2 px-1 pb-3 text-sm font-semibold transition ${
                activeTab === "templates"
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              Template library
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {templates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("forms")}
              className={`border-b-2 px-1 pb-3 text-sm font-semibold transition ${
                activeTab === "forms"
                  ? "border-blue-700 text-blue-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              My forms
              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {forms.length}
              </span>
            </button>
          </nav>
        </div>

        {activeTab === "templates" && (
          <section className="pt-7">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Ready-to-configure templates
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                  Start from the organisation's standard support, risk,
                  housing and tenancy paperwork.
                </p>
              </div>

              <div className="text-sm text-slate-500">
                {filteredTemplates.length} of {templates.length} templates
              </div>
            </div>

            <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                  Search
                </span>
                <input
                  aria-label="Search templates"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by template name or purpose..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-16 pr-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                aria-label="Filter templates by category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {filteredTemplates.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <h3 className="font-semibold text-slate-900">
                  No matching templates
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Try another search term or select a different category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("All templates");
                  }}
                  className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredTemplates.map((template, index) => (
                  <article
                    key={template.id}
                    className="flex min-h-[260px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold ring-1 ${accentStyles[template.accent]}`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                        {template.category}
                      </span>
                    </div>

                    <h3 className="mt-5 text-base font-bold leading-6 text-slate-900">
                      {template.name}
                    </h3>

                    <p className="mt-2 flex-1 text-sm leading-6 text-slate-500">
                      {template.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-xs text-slate-400">
                        {template.sections.length} planned sections
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedTemplate(template)}
                        className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                      >
                        Preview template
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="mt-7 rounded-2xl border border-blue-100 bg-blue-50/70 p-5">
              <h3 className="text-sm font-bold text-slate-900">
                How templates will work
              </h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Each template will become its own editable form in your
                organisation. Managers will be able to review it, publish it
                and assign it to clients. Each client's completed form will
                remain a separate record.
              </p>
            </div>
          </section>
        )}

        {activeTab === "forms" && (
          <section className="pt-7">
            <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Your organisation's forms
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Manage drafts, published forms and archived forms.
                </p>
              </div>
              <span className="text-sm text-slate-500">
                {forms.length} {forms.length === 1 ? "form" : "forms"}
              </span>
            </div>

            {forms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl font-bold text-blue-700">
                  +
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  No forms created yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                  Your organisation's forms will appear here once you create
                  a custom form or configure a library template.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Create a custom form
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="hidden grid-cols-12 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
                  <div className="col-span-5">Form</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2">Versions</div>
                  <div className="col-span-2">Submissions</div>
                  <div className="col-span-1">Updated</div>
                </div>

                <div className="divide-y divide-slate-100">
                  {forms.map((form) => (
                    <article
                      key={form.id}
                      className="grid gap-3 px-6 py-5 md:grid-cols-12 md:items-center md:gap-4"
                    >
                      <div className="md:col-span-5">
                        <h3 className="font-semibold text-slate-900">
                          {form.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          {form.description || "No description provided."}
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[form.status]}`}
                        >
                          {form.status}
                        </span>
                      </div>

                      <div className="text-sm text-slate-600 md:col-span-2">
                        <span className="font-semibold md:hidden">Versions: </span>
                        {form._count.versions}
                      </div>

                      <div className="text-sm text-slate-600 md:col-span-2">
                        <span className="font-semibold md:hidden">Submissions: </span>
                        {form._count.submissions}
                      </div>

                      <div className="text-sm text-slate-500 md:col-span-1">
                        {new Date(form.updatedAt).toLocaleDateString()}
                      </div>

                      <div className="md:col-span-12">
                        <a
                          href={`/org/${encodeURIComponent(slug)}/forms/${encodeURIComponent(form.id)}`}
                          className="inline-flex items-center rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                        >
                          Open form editor →
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {selectedTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTemplate(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-preview-title"
            className="my-8 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="border-b border-slate-100 p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${accentStyles[selectedTemplate.accent]}`}
                  >
                    {selectedTemplate.category}
                  </span>
                  <h2
                    id="template-preview-title"
                    className="mt-3 text-xl font-bold text-slate-950"
                  >
                    {selectedTemplate.name}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {selectedTemplate.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTemplate(null)}
                  aria-label="Close template preview"
                  className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="space-y-6 p-6 sm:p-7">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  What this template is for
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {selectedTemplate.purpose}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Planned form sections
                </h3>
                <ol className="mt-3 space-y-2">
                  {selectedTemplate.sections.map((section, index) => (
                    <li
                      key={section}
                      className="flex items-start gap-3 rounded-xl bg-slate-50 px-4 py-3"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                        {index + 1}
                      </span>
                      <span className="pt-0.5 text-sm font-medium text-slate-700">
                        {section}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Source document
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Beyond Shelter UK CIC — {selectedTemplate.sourcePages}
                </p>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-sm font-semibold text-blue-900">
                  Ready to configure and use
                </p>
                <p className="mt-1 text-sm leading-6 text-blue-800">
                  Using this template creates a separate editable draft form
                  with its structured sections and response fields. You can
                  review and configure the form before publishing it and
                  assigning it to clients. Client submissions and supporting
                  document uploads remain independently linked to each client.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse justify-between gap-3 border-t border-slate-100 bg-slate-50 p-5 sm:flex-row">
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                disabled={loading}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                Close preview
              </button>

              <button
                type="button"
                onClick={handleUseTemplate}
                disabled={loading}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Creating template..." : "Use this template"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
