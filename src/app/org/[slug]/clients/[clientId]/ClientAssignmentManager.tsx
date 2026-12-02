"use client";

import { useEffect, useState } from "react";

type StaffMember = {
  membershipId: string;
  name: string | null;
  email: string;
};

type Assignment = {
  id: string;
  membershipId: string;
  name: string | null;
  email: string;
  role: string;
  membershipStatus: string;
  assignedAt: string;
  assignedBy: string | null;
};

type AssignmentResponse = {
  availableStaff: StaffMember[];
  assignments: Assignment[];
};

type ClientAssignmentManagerProps = {
  slug: string;
  clientId: string;
};

export default function ClientAssignmentManager({
  slug,
  clientId,
}: ClientAssignmentManagerProps) {
  const endpoint =
    `/api/org/${encodeURIComponent(slug)}/clients/` +
    `${encodeURIComponent(clientId)}/assignments`;

  const [availableStaff, setAvailableStaff] = useState<StaffMember[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAssignments() {
      setLoading(true);
      setError("");

      try {
        const result = await fetch(endpoint, {
          method: "GET",
          cache: "no-store",
        });

        const data = await result.json();

        if (!result.ok) {
          throw new Error(
            data.message || "Unable to load staff assignments.",
          );
        }

        if (!cancelled) {
          const payload = data as AssignmentResponse;
          setAvailableStaff(payload.availableStaff ?? []);
          setAssignments(payload.assignments ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load staff assignments.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAssignments();

    return () => {
      cancelled = true;
    };
  }, [endpoint, reloadKey]);

  const assignedMembershipIds = new Set(
    assignments.map((item) => item.membershipId),
  );

  const unassignedStaff = availableStaff.filter(
    (item) => !assignedMembershipIds.has(item.membershipId),
  );

  async function handleAssign() {
    if (!selectedMembershipId || busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipId: selectedMembershipId,
        }),
      });

      const data = await result.json();

      if (!result.ok) {
        throw new Error(data.message || "Unable to assign staff member.");
      }

      setSelectedMembershipId("");
      setNotice(data.message || "Staff member assigned successfully.");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to assign staff member.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(membershipId: string) {
    if (busy) return;

    const confirmed = window.confirm(
      "Remove this staff member's access to this client?",
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membershipId }),
      });

      const data = await result.json();

      if (!result.ok) {
        throw new Error(data.message || "Unable to remove assignment.");
      }

      setNotice(data.message || "Staff assignment removed.");
      setReloadKey((value) => value + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove assignment.",
      );
    } finally {
      setBusy(false);
    }
  }

  function formatAssignedDate(value: string) {
    return new Intl.DateTimeFormat("en", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  }

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Assigned staff
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Control which staff members can access this client profile.
          </p>
        </div>

        <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
          {assignments.length} assigned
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

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <select
          value={selectedMembershipId}
          onChange={(event) => setSelectedMembershipId(event.target.value)}
          disabled={loading || busy || unassignedStaff.length === 0}
          className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
        >
          <option value="">
            {unassignedStaff.length === 0
              ? "No unassigned active staff available"
              : "Select an active staff member"}
          </option>

          {unassignedStaff.map((staff) => (
            <option
              key={staff.membershipId}
              value={staff.membershipId}
            >
              {staff.name || staff.email} — {staff.email}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleAssign}
          disabled={!selectedMembershipId || busy || loading}
          className="min-h-11 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Please wait..." : "Assign staff"}
        </button>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-semibold text-slate-800">
          Current assignments
        </h3>

        {loading ? (
          <p className="mt-4 text-sm text-slate-500">
            Loading staff assignments...
          </p>
        ) : assignments.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-5 py-8 text-center">
            <p className="font-semibold text-slate-700">
              No staff assigned yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Assign an active staff member to grant access to this client.
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {assignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-slate-800">
                    {assignment.name || assignment.email}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    {assignment.email}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Assigned {formatAssignedDate(assignment.assignedAt)}
                    {assignment.assignedBy
                      ? ` by ${assignment.assignedBy}`
                      : ""}
                  </p>

                  {assignment.membershipStatus !== "ACTIVE" && (
                    <p className="mt-1 text-xs font-semibold text-amber-700">
                      Membership {assignment.membershipStatus.toLowerCase()}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(assignment.membershipId)}
                  disabled={busy}
                  className="w-fit rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Remove access
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
