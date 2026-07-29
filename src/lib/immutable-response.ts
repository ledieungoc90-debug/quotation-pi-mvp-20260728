import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

export function immutableFileResponse(
  request: Request,
  bytes: Buffer,
  headers: Record<string, string>,
) {
  const etag = `"${createHash("sha256").update(bytes).digest("hex")}"`;
  const sharedHeaders = {
    ...headers,
    "Cache-Control": "private, max-age=31536000, immutable",
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
  };

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers: sharedHeaders });
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      ...sharedHeaders,
      "Content-Length": String(bytes.length),
    },
  });
}
