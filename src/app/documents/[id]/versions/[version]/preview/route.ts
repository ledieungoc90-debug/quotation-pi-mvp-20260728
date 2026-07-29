import { NextResponse } from "next/server";
import { immutableFileResponse } from "@/lib/immutable-response";
import { readVersionPreview } from "@/modules/documents/export/service";

export async function GET(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; version: string }>;
  },
) {
  const { id, version } = await params;
  const versionNumber = Number(version);
  if (!Number.isInteger(versionNumber) || versionNumber < 1) {
    return new NextResponse("Invalid version", { status: 400 });
  }

  try {
    const bytes = await readVersionPreview(id, versionNumber);
    return immutableFileResponse(request, bytes, {
      "Content-Type": "image/png",
      "Content-Disposition": `inline; filename="document-v${versionNumber}-preview.png"`,
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
