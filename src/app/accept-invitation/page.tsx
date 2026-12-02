import InvitationAcceptanceForm from "./InvitationAcceptanceForm";

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return <InvitationAcceptanceForm token={token ?? ""} />;
}