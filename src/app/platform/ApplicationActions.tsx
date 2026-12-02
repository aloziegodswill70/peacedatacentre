"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ApplicationActions({
  applicationId,
}: {
  applicationId: string;
}) {
  const router = useRouter();

  const [processing, setProcessing] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [invitationUrl, setInvitationUrl] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleAction(action: "approve" | "reject") {
    if (processing) return;

    if (
      action === "reject" &&
      !window.confirm("Are you sure you want to reject this organization application?")
    ) {
      return;
    }

    setProcessing(action);
    setError("");
    setMessage("");
    setInvitationUrl("");
    setCopied(false);

    try {
      const response = await fetch(
        `/api/platform/applications/${encodeURIComponent(applicationId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to process this application.");
      }

      setMessage(data.message || "Application updated successfully.");

      if (action === "approve" && data.invitationUrl) {
        setInvitationUrl(data.invitationUrl);
      }

      if (action === "reject") {
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred."
      );
    } finally {
      setProcessing(null);
    }
  }

  async function copyInvitation() {
    if (!invitationUrl) return;

    try {
      await navigator.clipboard.writeText(invitationUrl);
      setCopied(true);
    } catch {
      setError("Copy failed. Select and copy the invitation link manually.");
    }
  }

  return (
    <div className="mt-4 w-full">
      {!message && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleAction("approve")}
            disabled={processing !== null}
            className="rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processing === "approve" ? "Approving..." : "Approve"}
          </button>

          <button
            type="button"
            onClick={() => handleAction("reject")}
            disabled={processing !== null}
            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {processing === "reject" ? "Rejecting..." : "Reject"}
          </button>
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3">
          <p className="text-sm font-semibold text-green-800">{message}</p>

          {invitationUrl && (
            <div className="mt-3">
              <p className="mb-2 text-xs font-semibold text-green-900">
                Owner invitation link — share this with the organization owner:
              </p>

              <input
                type="text"
                readOnly
                value={invitationUrl}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-md border border-green-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none"
                aria-label="Owner invitation URL"
              />

              <button
                type="button"
                onClick={copyInvitation}
                className="mt-2 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
              >
                {copied ? "Copied!" : "Copy invitation link"}
              </button>

              <p className="mt-2 text-xs text-green-800">
                This invitation expires after seven days. Share it securely.
              </p>

              <button
                type="button"
                onClick={() => router.refresh()}
                className="mt-3 rounded-lg border border-green-300 bg-white px-4 py-2 text-xs font-semibold text-green-800 hover:bg-green-100"
              >
                Done — refresh dashboard
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}