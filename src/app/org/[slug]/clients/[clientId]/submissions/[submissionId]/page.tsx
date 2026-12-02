import ClientSubmissionEditor from "./ClientSubmissionEditor";

type PageProps = {
  params: Promise<{
    slug: string;
    clientId: string;
    submissionId: string;
  }>;
};

export default async function ClientSubmissionPage({ params }: PageProps) {
  const { slug, clientId, submissionId } = await params;

  return (
    <ClientSubmissionEditor
      slug={slug}
      clientId={clientId}
      submissionId={submissionId}
    />
  );
}
