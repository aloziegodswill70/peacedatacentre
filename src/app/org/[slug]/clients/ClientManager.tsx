"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

type ClientItem = {
  id: string;
  clientReference: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  email: string | null;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  createdAt: string;
};

type Props = {
  slug: string;
  organizationName: string;
  canCreateClients: boolean;
  initialClients: ClientItem[];
  initialTotal: number;
};

export default function ClientManager({
  slug,
  organizationName,
  canCreateClients,
  initialClients,
  initialTotal,
}: Props) {
  const [clients, setClients] = useState(initialClients);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSearching(true);

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());

      const response = await fetch(
        `/api/org/${encodeURIComponent(slug)}/clients?${params.toString()}`
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to search client records.");
      }

      setClients(result.clients);
      setTotal(result.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    setLoading(true);

    try {
      const response = await fetch(
        `/api/org/${encodeURIComponent(slug)}/clients`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName,
            lastName,
            email,
            phone,
            dateOfBirth,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to register client.");
      }

      const newClient: ClientItem = {
        ...result.client,
        dateOfBirth: result.client.dateOfBirth
          ? new Date(result.client.dateOfBirth).toISOString()
          : null,
        createdAt: new Date(result.client.createdAt).toISOString(),
      };

      setClients((current) => [newClient, ...current]);
      setTotal((current) => current + 1);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setDateOfBirth("");
      setShowCreate(false);
      setSearch("");
      setSuccess(`Client profile created successfully. Reference: ${newClient.clientReference}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to register client."
      );
    } finally {
      setLoading(false);
    }
  }

  const statusStyles: Record<ClientItem["status"], string> = {
    ACTIVE: "bg-emerald-50 text-emerald-700",
    INACTIVE: "bg-amber-50 text-amber-700",
    ARCHIVED: "bg-slate-100 text-slate-600",
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5">
          <div>
            <Link
              href={`/org/${encodeURIComponent(slug)}`}
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              PeaceData<span className="text-blue-700">Center</span>
            </Link>
            <p className="mt-1 text-xs text-slate-500">
              Client management workspace
            </p>
          </div>

          <Link
            href={`/org/${encodeURIComponent(slug)}`}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to dashboard
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
              Organization workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Client records
            </h1>
            <p className="mt-2 text-slate-600">
              Register and manage client profiles for {organizationName}.
            </p>
          </div>

          {canCreateClients && (
          <button
            type="button"
            onClick={() => {
              setShowCreate((current) => !current);
              setError("");
              setSuccess("");
            }}
            className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
          >
            {showCreate ? "Close form" : "+ Register client"}
          </button>
          )}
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

        {canCreateClients && showCreate && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">
              Register a new client
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create the client profile before starting any client-specific forms or submissions.
            </p>

            <form onSubmit={handleCreate} className="mt-6 grid gap-5 sm:grid-cols-2">
<div>
                <label htmlFor="client-dob" className="mb-2 block text-sm font-semibold text-slate-700">
                  Date of birth <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="client-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="client-first-name" className="mb-2 block text-sm font-semibold text-slate-700">
                  First name
                </label>
                <input
                  id="client-first-name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  required
                  maxLength={80}
                  autoComplete="given-name"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="client-last-name" className="mb-2 block text-sm font-semibold text-slate-700">
                  Last name
                </label>
                <input
                  id="client-last-name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  required
                  maxLength={80}
                  autoComplete="family-name"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="client-email" className="mb-2 block text-sm font-semibold text-slate-700">
                  Email <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="client-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label htmlFor="client-phone" className="mb-2 block text-sm font-semibold text-slate-700">
                  Phone number <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="client-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  maxLength={30}
                  autoComplete="tel"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-wrap gap-3 sm:col-span-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Registering..." : "Create client profile"}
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
          <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">All clients</h2>
              <p className="mt-1 text-sm text-slate-500">
                {total} {total === 1 ? "client profile" : "client profiles"} in this organization
              </p>
            </div>

            <form onSubmit={handleSearch} className="flex w-full gap-2 sm:max-w-md">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, reference, email or phone"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={searching}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {searching ? "..." : "Search"}
              </button>
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setClients(initialClients);
                    setTotal(initialTotal);
                  }}
                  className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-500 hover:bg-slate-100"
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          {clients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700">
                +
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                No client records found
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                Register a client profile to begin organizing their information and future form submissions.
              </p>
              {canCreateClients && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Register first client
              </button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="hidden grid-cols-12 gap-4 border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-500 md:grid">
                <div className="col-span-3">Client</div>
                <div className="col-span-2">Reference</div>
                <div className="col-span-3">Contact</div>
                <div className="col-span-2">Date of birth</div>
                <div className="col-span-2">Status</div>
              </div>

              <div className="divide-y divide-slate-100">
                {clients.map((client) => (
                  <article key={client.id} className="grid gap-3 px-6 py-5 md:grid-cols-12 md:items-center md:gap-4">
                    <div className="md:col-span-3">
                      <h3 className="font-semibold text-slate-900">
                        <Link
                          href={`/org/${encodeURIComponent(slug)}/clients/${encodeURIComponent(client.id)}`}
                          className="hover:text-blue-700 hover:underline"
                        >
                          {client.firstName} {client.lastName}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Added {new Date(client.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="text-sm text-slate-600 md:col-span-2">
                      <span className="font-semibold md:hidden">Reference: </span>
                      {client.clientReference}
                    </div>

                    <div className="text-sm text-slate-600 md:col-span-3">
                      {client.email && <p>{client.email}</p>}
                      {client.phone && <p className="mt-1">{client.phone}</p>}
                      {!client.email && !client.phone && (
                        <span className="text-slate-400">No contact details</span>
                      )}
                    </div>

                    <div className="text-sm text-slate-600 md:col-span-2">
                      <span className="font-semibold md:hidden">Date of birth: </span>
                      {client.dateOfBirth
                        ? new Date(client.dateOfBirth).toLocaleDateString()
                        : "—"}
                    </div>

                    <div className="md:col-span-2">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[client.status]}`}>
                        {client.status}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {clients.length > 0 && clients.length < total && (
            <p className="mt-4 text-center text-sm text-slate-500">
              Showing {clients.length} of {total} clients. More records can be loaded in a later pagination step.
            </p>
          )}
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-5 text-xs text-slate-500">
          {organizationName} · PeaceDataCenter
        </footer>
      </div>
    </main>
  );
}

