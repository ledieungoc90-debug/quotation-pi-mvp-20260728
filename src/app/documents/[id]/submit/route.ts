import { NextResponse } from "next/server";
import { submitDocument } from "@/modules/documents/submit/service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    return NextResponse.json(await submitDocument(id));
  } catch (error) {
    if (error instanceof Error && error.message === "Document not found") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    const issues =
      error && typeof error === "object" && "issues" in error
        ? (error as { issues: unknown }).issues
        : undefined;
    if (issues) {
      return NextResponse.json(
        { error: "Document is incomplete", issues },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "PI submission failed" },
      { status: 500 },
    );
  }
}
