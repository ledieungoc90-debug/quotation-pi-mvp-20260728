import { NextResponse } from "next/server";
import { DEFAULT_TENANT_ID, bootstrapDefaultProductSources } from "@/modules/product-sources/bootstrap";
import { createProductSourceAdapter } from "@/modules/product-sources/registry";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sourceId: string }> },
) {
  bootstrapDefaultProductSources();
  const { sourceId } = await params;
  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const products = await createProductSourceAdapter(
      DEFAULT_TENANT_ID,
      sourceId,
    ).listProducts(query);
    return NextResponse.json({ ok: true, products });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Product source unavailable";
    const status =
      message === "Product source not available" ? 404 : 502;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
