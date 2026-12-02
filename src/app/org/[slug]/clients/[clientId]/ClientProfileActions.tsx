"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ClientProfileActionsProps = {
  slug: string;
  clientId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  email: string | null;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
};

export default function ClientProfileActions({
  slug,
  clientId,
  firstName,
  lastName,
  dateOfBirth,
  email,
  phone,
  status,
}: ClientProfileActionsProps) {
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    firstName,
    lastName,
    dateOfBirth: dateOfBirth ? dateOfBirth.slice(0, 10) : "",
    email: email ?? "",
    phone: phone ?? "",
    status: status === "ARCHIVED" ? "ACTIVE" : status,
  });

  const endpoint = `/api/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(clientId)}`;

  function updateField(
    field: keyof typeof form,
    value: string,
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          dateOfBirth: form.dateOfBirth || null,
          email: form.email || null,
          phone: form.phone || null,
          ...(status !== "ARCHIVED" ? { status: form.status } : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to update client profile.");
      }

      setEditing(false);
      setMessage(result.message || "Client profile updated successfully.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update client profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(nextStatus: "ACTIVE" | "ARCHIVED") {
    const confirmation =
      nextStatus === "ARCHIVED"
        ? "Archive this client profile? The record and its history will be retained."
        : "Restore this client profile and make it active again?";

    if (!window.confirm(confirmation)) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to change client status.");
      }

      setMessage(result.message || "Client status updated.");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to change client status.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-5 border-t border-slate-100 pt-5">
      <div className="flex flex-wrap items-center gap-3">
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setMessage("");
              setEditing(true);
            }}
            disabled={saving}
            className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Edit client details
          </button>
        )}

        {status === "ARCHIVED" ? (
          <button
            type="button"
            onClick={() => changeStatus("ACTIVE")}
            disabled={saving}
            className="rounded-lg border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
          >
            {saving ? "Please wait..." : "Restore client"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => changeStatus("ARCHIVED")}
            disabled={saving}
            className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            {saving ? "Please wait..." : "Archive client"}
          </button>
        )}
      </div>

      {message && (
        <p className="mt-3 text-sm font-medium text-emerald-700" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="mt-3 text-sm font-medium text-red-600" role="alert">
          {error}
        </p>
      )}

      {editing && (
        <form
          onSubmit={saveProfile}
          className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-bold text-slate-900">Edit client details</h3>
              <p className="mt-1 text-xs text-slate-500">
                Update the client's personal and contact information.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              Client reference cannot be changed.
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                First name
              </span>
              <input
                required
                maxLength={80}
                value={form.firstName}
                onChange={(event) => updateField("firstName", event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                Last name
              </span>
              <input
                required
                maxLength={80}
                value={form.lastName}
                onChange={(event) => updateField("lastName", event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                Date of birth
              </span>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(event) => updateField("dateOfBirth", event.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                Email address
              </span>
              <input
                type="email"
                maxLength={254}
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">
                Phone number
              </span>
              <input
                type="tel"
                maxLength={30}
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </label>

            {status !== "ARCHIVED" && (
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">
                  Client status
                </span>
                <select
                  value={form.status}
                  onChange={(event) => updateField("status", event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </label>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setError("");
              }}
              disabled={saving}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
