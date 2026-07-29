import { NextResponse } from "next/server";
import { renderDraftPreview } from "@/modules/documents/preview/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const bytes = await renderDraftPreview(id);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "image/png",
        "Content-Disposition": 'inline; filename="PI-DRAFT-preview.png"',
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
