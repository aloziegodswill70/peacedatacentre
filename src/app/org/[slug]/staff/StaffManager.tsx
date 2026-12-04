"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type StaffMember = {
  id: string;
  userId: string;
  name: string | null;
  email: string;
  role: string;
  status: string;
  joinedAt: string;
  updatedAt: string;
  activity: {
    submissionCount: number;
    clientsWorkedOn: number;
  };
  assignedClients: {
    id: string;
    name: string;
    clientReference: string;
    status: string;
  }[];
};

type StaffInvitation = {
  id: string;
  email: string;
  role: string;
  status: "PENDING" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  invitedBy: string;
};

type StaffData = {
  members: StaffMember[];
  invitations: StaffInvitation[];
  summary: {
    totalMembers: number;
    activeMembers: number;
    suspendedMembers: number;
    pendingInvitations: number;
  };
};

export default function StaffManager({
  slug,
  organizationName,
}: {
  slug: string;
  organizationName: string;
}) {
  const [data, setData] = useState<StaffData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [email, setEmail] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const [invitationUrl, setInvitationUrl] = useState("");
  const [invitedEmail, setInvitedEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [actionId, setActionId] = useState("");
  const [invitationActionId, setInvitationActionId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const apiUrl = `/api/org/${encodeURIComponent(slug)}/staff`;

  const loadStaff = useCallback(async (initial = false) => {
    if (initial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }

    try {
      const response = await fetch(apiUrl, {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load staff directory.",
        );
      }

      setData(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load staff directory.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void loadStaff(true);
  }, [loadStaff]);

  async function handleInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setInvitationUrl("");
    setSubmitting(true);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to create staff invitation.",
        );
      }

      setInvitationUrl(result.invitationUrl);
      setInvitedEmail(result.invitation.email);
      setEmail("");
      setSuccess("Staff invitation created successfully.");
      await loadStaff();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create staff invitation.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(
    member: StaffMember,
    status: "ACTIVE" | "SUSPENDED",
  ) {
    const action =
      status === "SUSPENDED" ? "suspend" : "reactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${member.name || member.email}?`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setActionId(member.id);

    try {
      const response = await fetch(
        `${apiUrl}/${encodeURIComponent(member.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to update staff membership.",
        );
      }

      setSuccess(result.message);
      await loadStaff();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update staff membership.",
      );
    } finally {
      setActionId("");
    }
  }

  async function handleRemove(member: StaffMember) {
    const confirmed = window.confirm(
      `Remove ${member.name || member.email} from ${organizationName}? This removes only their membership in this organization. Their account and historical records will remain.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setActionId(member.id);

    try {
      const response = await fetch(
        `${apiUrl}/${encodeURIComponent(member.id)}`,
        {
          method: "DELETE",
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to remove staff membership.",
        );
      }

      setSuccess(result.message);
      await loadStaff();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove staff membership.",
      );
    } finally {
      setActionId("");
    }
  }

  async function handleResendInvitation(invitation: StaffInvitation) {
    setError("");
    setSuccess("");
    setInvitationActionId(invitation.id);

    try {
      const response = await fetch(apiUrl, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitationId: invitation.id,
          action: "RESEND",
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || result.error || "Unable to resend this invitation.");
      }

      if (typeof result.invitationUrl === "string") {
        setInvitationUrl(result.invitationUrl);
        setInvitedEmail(invitation.email);
        setShowInvite(true);
      }

      setSuccess(`A new invitation link has been generated for ${invitation.email}.`);
      await loadStaff();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to resend this invitation.",
      );
    } finally {
      setInvitationActionId("");
    }
  }

  async function handleCancelInvitation(invitation: StaffInvitation) {
    const confirmed = window.confirm(
      `Cancel the invitation for ${invitation.email}? Its invitation link will stop working.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setInvitationActionId(invitation.id);

    try {
      const response = await fetch(apiUrl, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId: invitation.id }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || result.error || "Unable to cancel this invitation.");
      }

      if (invitedEmail.toLowerCase() === invitation.email.toLowerCase()) {
        setInvitationUrl("");
        setInvitedEmail("");
      }

      setSuccess(`The invitation for ${invitation.email} has been cancelled.`);
      await loadStaff();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to cancel this invitation.",
      );
    } finally {
      setInvitationActionId("");
    }
  }
  async function copyInvitationLink() {
    try {
      await navigator.clipboard.writeText(invitationUrl);
      setSuccess("Invitation link copied to clipboard.");
    } catch {
      setError(
        "Unable to copy automatically. Select and copy the invitation link manually.",
      );
    }
  }

  const summary = data?.summary ?? {
    totalMembers: 0,
    activeMembers: 0,
    suspendedMembers: 0,
    pendingInvitations: 0,
  };

  const filteredMembers = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return (data?.members ?? []).filter((member) => {
      const matchesSearch =
        !query ||
        (member.name || "").toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query) ||
        member.role.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || member.status === statusFilter;

      const matchesRole =
        roleFilter === "ALL" || member.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [data, searchTerm, statusFilter, roleFilter]);

  return (
    <>
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            Organization workspace
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Staff Directory
          </h1>
          <p className="mt-2 text-slate-600">
            Invite and manage staff access for {organizationName}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowInvite((current) => !current);
            setError("");
            setSuccess("");
            setInvitationUrl("");
          }}
          className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
        >
          {showInvite ? "Close form" : "+ Invite staff"}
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

      {showInvite && (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            Invite a staff member
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Generate a secure invitation link to share with them.
            It expires after seven days.
          </p>

          <form
            onSubmit={handleInvite}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
              placeholder="staff@example.com"
              autoComplete="email"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Creating invitation..." : "Create invitation"}
            </button>
          </form>

          {invitationUrl && (
            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-sm font-semibold text-blue-900">
                Invitation ready for {invitedEmail}
              </p>
              <p className="mt-1 text-xs leading-5 text-blue-800">
                Share this link securely with the invited staff member.
                It can only be used once and expires after seven days.
              </p>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  readOnly
                  value={invitationUrl}
                  aria-label="Staff invitation link"
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs text-slate-700"
                />
                <button
                  type="button"
                  onClick={copyInvitationLink}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Copy link
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total members",
            value: summary.totalMembers,
            description: "Organization memberships",
          },
          {
            label: "Active members",
            value: summary.activeMembers,
            description: "Currently active",
          },
          {
            label: "Suspended members",
            value: summary.suspendedMembers,
            description: "Access suspended",
          },
          {
            label: "Pending invitations",
            value: summary.pendingInvitations,
            description: "Awaiting acceptance",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm font-medium text-slate-500">
              {item.label}
            </p>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {loading ? "—" : item.value}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {item.description}
            </p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Organization members
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review staff membership status and recorded activity.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadStaff()}
            disabled={refreshing || loading}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search name, email or role..."
            aria-label="Search staff members"
            className="min-w-0 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter staff by status"
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="INVITED">Invited</option>
          </select>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter staff by role"
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600"
          >
            <option value="ALL">All roles</option>
            <option value="STAFF">Staff</option>
            <option value="MANAGER">Managers</option>
            <option value="ADMIN">Administrators</option>
            <option value="OWNER">Owners</option>
          </select>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center text-sm text-slate-500">
            Loading organization members...
          </div>
        ) : !data || filteredMembers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <h3 className="text-lg font-bold text-slate-900">
              {data && data.members.length > 0
                ? "No matching staff members"
                : "No organization members found"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {data && data.members.length > 0
                ? "Try changing your search or filters."
                : "Organization memberships will appear here when accounts join this organization."}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="hidden grid-cols-12 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid">
              <div className="col-span-3">Member</div>
              <div className="col-span-2">Role</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Submissions</div>
              <div className="col-span-1">Assigned</div>
              <div className="col-span-2">Actions</div>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredMembers.map((member) => {
                const isStaff = member.role === "STAFF";
                const busy = actionId === member.id;

                return (
                  <article
                    key={member.id}
                    className="grid gap-4 px-6 py-5 lg:grid-cols-12 lg:items-center"
                  >
                    <div className="lg:col-span-3">
                      <h3 className="font-semibold text-slate-900">
                        {member.name || "Unnamed member"}
                      </h3>
                      <p className="mt-1 break-all text-sm text-slate-500">
                        {member.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Joined {new Date(member.joinedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="text-sm text-slate-600 lg:col-span-2">
                      <span className="font-semibold lg:hidden">Role: </span>
                      {member.role.replace("_", " ")}
                    </div>

                    <div className="lg:col-span-2">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          member.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : member.status === "SUSPENDED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {member.status}
                      </span>
                    </div>

                    <div className="text-sm text-slate-600 lg:col-span-2">
                      <span className="font-semibold lg:hidden">
                        Submissions:{" "}
                      </span>
                      {member.activity.submissionCount}
                    </div>

                    <div className="text-sm text-slate-600 lg:col-span-1">
                      <span className="font-semibold lg:hidden">
                        Assigned clients:{" "}
                      </span>

                      <p className="font-semibold text-slate-900">
                        {member.assignedClients.length}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Worked on {member.activity.clientsWorkedOn}
                      </p>

                      {member.assignedClients.length > 0 && (
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs font-semibold text-blue-700 hover:text-blue-900">
                            View clients
                          </summary>

                          <div className="mt-2 max-h-40 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
                            {member.assignedClients.map((client) => (
                              <div key={client.id} className="text-xs">
                                <p className="font-semibold text-slate-800">
                                  {client.name}
                                </p>
                                <p className="text-slate-500">
                                  {client.clientReference} · {client.status}
                                </p>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 lg:col-span-2">
                      {isStaff ? (
                        <>
                          {member.status === "ACTIVE" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleStatusChange(member, "SUSPENDED")
                              }
                              className="rounded-lg border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                            >
                              {busy ? "..." : "Suspend"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleStatusChange(member, "ACTIVE")
                              }
                              className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                            >
                              {busy ? "..." : "Reactivate"}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemove(member)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Protected role
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="mt-10">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            Staff invitations
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Invitations awaiting acceptance or recently expired.
          </p>
        </div>

        {!data || data.invitations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <p className="text-sm text-slate-500">
              No staff invitations found.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="divide-y divide-slate-100">
              {data.invitations.map((invitation) => (
                <article
                  key={invitation.id}
                  className="flex flex-col justify-between gap-3 px-6 py-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="break-all font-semibold text-slate-900">
                      {invitation.email}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Invited by {invitation.invitedBy} ·{" "}
                      {new Date(invitation.createdAt).toLocaleDateString()}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Expires{" "}
                      {new Date(invitation.expiresAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                        invitation.status === "PENDING"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {invitation.status}
                    </span>

                    <button
                      type="button"
                      disabled={Boolean(invitationActionId)}
                      onClick={() => void handleResendInvitation(invitation)}
                      className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                    >
                      {invitationActionId === invitation.id ? "Working..." : "Resend"}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(invitationActionId)}
                      onClick={() => void handleCancelInvitation(invitation)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">
        {organizationName} · PeaceDataCenter
      </footer>
    </>
  );
}


