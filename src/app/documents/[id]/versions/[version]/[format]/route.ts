import { NextResponse } from "next/server";
import { readVersionFile } from "@/modules/documents/export/service";

export async function GET(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; version: string; format: string }>;
  },
) {
  const { id, version, format } = await params;
  if (format !== "xlsx" && format !== "pdf") {
    return new NextResponse("Invalid format", { status: 400 });
  }

  const versionNumber = Number(version);
  if (!Number.isInteger(versionNumber) || versionNumber < 1) {
    return new NextResponse("Invalid version", { status: 400 });
  }

  try {
    const bytes = await readVersionFile(id, versionNumber, format);
    const url = new URL(request.url);
    const inline =
      format === "pdf" && url.searchParams.get("disposition") === "inline";
    const disposition = inline ? "inline" : "attachment";

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type":
          format === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `${disposition}; filename="document-v${versionNumber}.${format}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
