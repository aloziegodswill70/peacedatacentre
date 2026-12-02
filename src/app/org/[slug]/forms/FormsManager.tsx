"use client";

import { useState } from "react";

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

type Props = {
  slug: string;
  organizationName: string;
  initialForms: FormItem[];
};

export default function FormsManager({
  slug,
  organizationName,
  initialForms,
}: Props) {
  const [forms, setForms] = useState(initialForms);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      const response = await fetch(`/api/org/${encodeURIComponent(slug)}/forms`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
        }),
      });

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
      setSuccess("Your form has been created as a draft.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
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
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <a href={`/org/${encodeURIComponent(slug)}`} className="text-xl font-bold tracking-tight text-slate-900">
              PeaceData<span className="text-blue-700">Center</span>
            </a>
            <p className="mt-1 text-xs text-slate-500">Form management workspace</p>
          </div>

          <a
            href={`/org/${encodeURIComponent(slug)}`}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to dashboard
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
              Form builder
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Digital forms
            </h1>
            <p className="mt-2 text-slate-600">
              Create and manage forms for {organizationName}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowCreate((value) => !value);
              setError("");
              setSuccess("");
            }}
            className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
          >
            {showCreate ? "Close form" : "+ Create new form"}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {showCreate && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Create a new form</h2>
            <p className="mt-1 text-sm text-slate-500">
              Start with a name and description. You can add questions and sections in the form editor.
            </p>

            <form onSubmit={handleCreate} className="mt-6 space-y-5">
              <div>
                <label htmlFor="form-name" className="mb-2 block text-sm font-semibold text-slate-700">
                  Form name
                </label>
                <input
                  id="form-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={3}
                  maxLength={120}
                  placeholder="e.g. Individual Risk Assessment"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="form-description" className="mb-2 block text-sm font-semibold text-slate-700">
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
                  {loading ? "Creating..." : "Create draft form"}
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

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Your forms</h2>
            <span className="text-sm text-slate-500">
              {forms.length} {forms.length === 1 ? "form" : "forms"}
            </span>
          </div>

          {forms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700">
                +
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                No forms created yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Create your first digital form to start collecting and organizing information for your organization.
              </p>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Create your first form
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
                  <article key={form.id} className="grid gap-3 px-6 py-5 md:grid-cols-12 md:items-center md:gap-4">
                    <div className="md:col-span-5">
                      <h3 className="font-semibold text-slate-900">{form.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {form.description || "No description provided."}
                      </p>
                    </div>

                    <div className="md:col-span-2">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[form.status]}`}>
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
      </div>
    </main>
  );
}

