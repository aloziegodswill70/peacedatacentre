"use client";

import { useCallback, useEffect, useState } from "react";

type CategoryItem = {
  id: string;
  name: string;
  isActive: boolean;
  isSystem: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

type Props = {
  slug: string;
  organizationName: string;
};

export default function DocumentCategoriesManager({
  slug,
  organizationName,
}: Props) {
  const endpoint =
    `/api/org/${encodeURIComponent(slug)}/document-categories`;

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${endpoint}?includeInactive=1`, {
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load document categories.");
      }

      setCategories(result.categories ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load document categories.",
      );
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  async function sendCategoryUpdate(
    categoryId: string,
    payload: { name?: string; isActive?: boolean },
  ) {
    setBusyId(categoryId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${endpoint}/${encodeURIComponent(categoryId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to update this category.");
      }

      setNotice(result.message || "Category updated successfully.");
      setEditingId("");
      setEditingName("");
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update this category.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = newName.trim();
    if (trimmedName.length < 2) {
      setError("Enter a category name with at least 2 characters.");
      return;
    }

    setCreating(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to create this category.");
      }

      setNewName("");
      setNotice(result.message || "Category created successfully.");
      await loadCategories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create this category.",
      );
    } finally {
      setCreating(false);
    }
  }

  function beginEditing(category: CategoryItem) {
    setEditingId(category.id);
    setEditingName(category.name);
    setError("");
    setNotice("");
  }

  const activeCount = categories.filter((category) => category.isActive).length;

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-blue-700">
              {organizationName}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              Document Categories
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Organise client documents into consistent categories. Deactivating
              a category prevents it from being selected for new uploads while
              preserving its existing document records.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Active categories
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {activeCount}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Add a category
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create a category that staff can select when uploading documents.
          </p>

          <form
            onSubmit={handleCreate}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={80}
              minLength={2}
              placeholder="e.g. Proof of Address"
              disabled={creating}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={creating || newName.trim().length < 2}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Adding..." : "Add category"}
            </button>
          </form>
        </section>

        <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
            <h2 className="font-bold text-slate-900">Your categories</h2>
            <p className="mt-1 text-sm text-slate-500">
              Rename categories or control whether they are available for new
              uploads.
            </p>
          </div>

          {loading ? (
            <p className="px-6 py-10 text-center text-sm text-slate-500">
              Loading categories...
            </p>
          ) : categories.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-semibold text-slate-800">
                No categories found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add your first document category above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {categories.map((category) => {
                const isEditing = editingId === category.id;
                const isBusy = busyId === category.id;

                return (
                  <div
                    key={category.id}
                    className={`flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
                      category.isActive ? "" : "bg-slate-50/80"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingName}
                          onChange={(event) =>
                            setEditingName(event.target.value)
                          }
                          maxLength={80}
                          minLength={2}
                          disabled={isBusy}
                          autoFocus
                          className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      ) : (
                        <p
                          className={`font-semibold ${
                            category.isActive
                              ? "text-slate-900"
                              : "text-slate-500"
                          }`}
                        >
                          {category.name}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            category.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {category.isActive ? "Active" : "Inactive"}
                        </span>
                        {category.isSystem && (
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                            Default category
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || editingName.trim().length < 2}
                            onClick={() =>
                              void sendCategoryUpdate(category.id, {
                                name: editingName.trim(),
                              })
                            }
                            className="rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                          >
                            {isBusy ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setEditingId("");
                              setEditingName("");
                            }}
                            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() => beginEditing(category)}
                            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyId)}
                            onClick={() =>
                              void sendCategoryUpdate(category.id, {
                                isActive: !category.isActive,
                              })
                            }
                            className={`rounded-lg px-3.5 py-2 text-sm font-semibold disabled:opacity-50 ${
                              category.isActive
                                ? "border border-amber-300 text-amber-800 hover:bg-amber-50"
                                : "border border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                            }`}
                          >
                            {isBusy
                              ? "Updating..."
                              : category.isActive
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          Categories are not deleted. Existing documents retain their category
          even if that category is later deactivated.
        </p>
      </div>
    </div>
  );
}