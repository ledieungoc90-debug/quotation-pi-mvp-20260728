import { NextResponse } from "next/server";
import { renderDraftPdf } from "@/modules/documents/preview/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const bytes = await renderDraftPdf(id);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="PI-DRAFT.pdf"',
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
