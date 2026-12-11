import { notFound } from "next/navigation";
import { getClient, getPaymentInstructions } from "@/lib/queries";
import { buildClientStatementPdf } from "@/lib/pdf";

export const preferredRegion = "sin1";

function clientPdfFilename(name: string) {
  // ASCII only: a response header can't carry Bangla (or any non-Latin) letters, and
  // trying to makes the whole download fail.
  const slug = name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("-");
  return `${slug || "Client"}-due-statement.pdf`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();

  const pdf = await buildClientStatementPdf(client, await getPaymentInstructions());
  const filename = clientPdfFilename(client.name);

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
