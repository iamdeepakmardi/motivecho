import { NextRequest, NextResponse } from "next/server";
import { storageService } from "@/lib/services/storage";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");

  if (!key) {
    return new NextResponse("Key parameter missing", { status: 400 });
  }

  const asset = await storageService.getAsset(key);
  if (!asset) {
    return new NextResponse("Asset not found", { status: 404 });
  }

  const buffer =
    typeof asset.content === "string"
      ? Buffer.from(asset.content, "utf8")
      : asset.content;
  const uint8Array = new Uint8Array(buffer);

  return new Response(uint8Array, {
    headers: {
      "Content-Type": asset.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
