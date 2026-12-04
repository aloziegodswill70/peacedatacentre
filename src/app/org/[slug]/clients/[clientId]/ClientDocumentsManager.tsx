"use client";

import { useCallback, useEffect, useState } from "react";

type DocumentItem = {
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
  formSubmission: {
    id: string;
    status: string;
    form: {
      name: string;
    };
  } | null;
};

type SubmissionItem = {
  id: string;
  status: string;
  canEdit: boolean;
  form: {
    name: string;
  };
};

type ClientDocumentsManagerProps = {
  slug: string;
  clientId: string;
};

export default function ClientDocumentsManager({
  slug,
  clientId,
}: ClientDocumentsManagerProps) {
  const baseEndpoint =
    `/api/org/${encodeURIComponent(slug)}/clients/` +
    `${encodeURIComponent(clientId)}`;

  const documentsEndpoint = `${baseEndpoint}/documents`;
  const submissionsEndpoint = `${baseEndpoint}/submissions`;
  const categoriesEndpoint =
    `/api/org/${encodeURIComponent(slug)}/document-categories`;

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [categories, setCategories] = useState<
    { id: string; name: string }[]
  >([]);
  const [categoryId, setCategoryId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submissionId, setSubmissionId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [documentResponse, submissionResponse, categoryResponse] =
        await Promise.all([
          fetch(documentsEndpoint, { cache: "no-store" }),
          fetch(submissionsEndpoint, { cache: "no-store" }),
          fetch(categoriesEndpoint, { cache: "no-store" }),
        ]);

      const [documentData, submissionData, categoryData] = await Promise.all([
        documentResponse.json(),
        submissionResponse.json(),
        categoryResponse.json(),
      ]);

      if (!documentResponse.ok) {
        throw new Error(
          documentData.message || "Unable to load client documents.",
        );
      }

      if (!submissionResponse.ok) {
        throw new Error(
          submissionData.message || "Unable to load form submissions.",
        );
      }

      if (!categoryResponse.ok) {
        throw new Error(
          categoryData.message || "Unable to load document categories.",
        );
      }

      setDocuments(documentData.documents ?? []);
      setSubmissions(submissionData.submissions ?? []);
      setCategories(categoryData.categories ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load client documents.",
      );
    } finally {
      setLoading(false);
    }
  }, [documentsEndpoint, submissionsEndpoint, categoriesEndpoint]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  function formatDate(value: string) {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  }

  function formatSize(value: string) {
    const bytes = Number(value);

    if (!Number.isFinite(bytes)) return "Unknown size";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file || uploading) {
      setError("Select a file before uploading.");
      return;
    }

    if (!displayName.trim()) {
      setError("Enter a name for this document.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    try {
      const formData = new FormData();

      formData.append("file", file);
      formData.append("displayName", displayName.trim());

      if (categoryId) {
        formData.append("categoryId", categoryId);
      }

      if (submissionId) {
        formData.append("submissionId", submissionId);
      }

      const response = await fetch(documentsEndpoint, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to upload document.");
      }

      setNotice(result.message || "Document uploaded successfully.");
      setDisplayName("");
      setSubmissionId("");
      setCategoryId("");
      setFile(null);

      const fileInput = document.getElementById(
        `client-document-file-${clientId}`,
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";

      await loadDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to upload document.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Documents
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Securely upload, preview and download client documents.
          </p>
        </div>

        <span className="text-sm font-semibold text-slate-500">
          {documents.length} available
        </span>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleUpload}
        className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5"
      >
        <h3 className="font-bold text-slate-900">
          Upload a document
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Accepted formats: PDF, JPG, JPEG, PNG and WEBP. Maximum file size: 10 MB.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold text-slate-700">
              Document name
            </span>
            <input
              required
              maxLength={120}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="e.g. Proof of Address"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-slate-700">
              Document category
            </span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Uncategorised</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-slate-700">
              Attach to
            </span>
            <select
              value={submissionId}
              onChange={(event) => setSubmissionId(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">General client document</option>
              {submissions
                .filter(
                  (submission) =>
                    submission.status === "DRAFT" && submission.canEdit === true,
                )
                .map((submission) => (
                <option key={submission.id} value={submission.id}>
                  {submission.form.name} — {submission.status}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="text-sm font-semibold text-slate-700">
              Select file
            </span>
            <input
              id={`client-document-file-${clientId}`}
              required
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(event) =>
                setFile(event.target.files?.[0] ?? null)
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"
            />
          </label>
        </div>

        {file && (
          <p className="mt-3 break-all text-xs text-slate-500">
            Selected: {file.name} · {formatSize(String(file.size))}
          </p>
        )}

        <button
          type="submit"
          disabled={uploading || !file || !displayName.trim()}
          className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? "Uploading document..." : "Upload document"}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-semibold text-slate-800">
          Uploaded documents
        </h3>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">
            Loading documents...
          </p>
        ) : documents.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-5 py-10 text-center">
            <p className="font-semibold text-slate-700">
              No documents attached
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Upload the first document using the form above.
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {documents.map((document) => {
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
                      Original file: {document.originalName}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {document.mimeType} · {formatSize(document.sizeBytes)}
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
                      {formatDate(document.createdAt)}
                    </p>

                    {document.formSubmission && (
                      <p className="mt-1 text-xs font-medium text-blue-700">
                        Form: {document.formSubmission.form.name}
                        {" · "}
                        {document.formSubmission.status}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <a
                      href={documentEndpoint}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Preview
                    </a>

                    <a
                      href={`${documentEndpoint}?download=1`}
                      className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-800"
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
  );
}
