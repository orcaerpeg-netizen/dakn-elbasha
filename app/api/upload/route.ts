import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("image") as File | null;
    const base64Str = formData.get("base64") as string | null;

    let cleanBase64 = "";
    let mimeType = "image/jpeg";

    if (file) {
      mimeType = file.type && file.type.startsWith("image/") ? file.type : "image/jpeg";
      const buffer = Buffer.from(await file.arrayBuffer());
      cleanBase64 = buffer.toString("base64");
    } else if (base64Str) {
      const mimeMatch = base64Str.match(/^data:(image\/[\w.+-]+);base64,/);
      if (mimeMatch) mimeType = mimeMatch[1];
      cleanBase64 = base64Str.replace(/^data:image\/[\w.+-]+;base64,/, "").trim();
    } else {
      return NextResponse.json(
        { success: false, error: "لم يتم إرسال أي صورة" },
        { status: 400 }
      );
    }

    if (!cleanBase64) {
      return NextResponse.json(
        { success: false, error: "ملف الصورة فارغ أو تالف" },
        { status: 400 }
      );
    }

    // 1. Try ImgBB quickly if API key is configured, else fall back to PostgreSQL storage
    const apiKey = (
      process.env.IMGBB_API_KEY ||
      process.env.NEXT_PUBLIC_IMGBB_API_KEY ||
      ""
    ).trim();

    if (apiKey) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);

        const bodyPayload = new URLSearchParams();
        bodyPayload.append("image", cleanBase64);

        const imgbbRes = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
          method: "POST",
          body: bodyPayload,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const ct = imgbbRes.headers.get("content-type") || "";
        if (imgbbRes.ok && ct.includes("application/json")) {
          const data = await imgbbRes.json();
          if (data?.success && data.data?.url) {
            return NextResponse.json({
              success: true,
              url: data.data.url,
              displayUrl: data.data.display_url || data.data.url,
              thumbUrl: data.data.thumb?.url || data.data.url,
              storage: "imgbb",
            });
          }
        }
      } catch {
        // ImgBB timed out, blocked, or returned non-JSON HTML -> seamless fallback below
      }
    }

    // 2. Permanent, instant fallback in Neon PostgreSQL served via /api/images/[id]
    const saved = await prisma.uploadedImage.create({
      data: {
        mimeType,
        data: cleanBase64,
      },
      select: { id: true },
    });

    const relativeUrl = `/api/images/${saved.id}`;
    const origin = new URL(req.url).origin;
    const absoluteUrl = `${origin}${relativeUrl}`;

    return NextResponse.json({
      success: true,
      url: relativeUrl,
      displayUrl: relativeUrl,
      thumbUrl: relativeUrl,
      absoluteUrl,
      storage: "database",
    });
  } catch (error: any) {
    console.error("Image Upload error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "حدث خطأ أثناء رفع الصورة" },
      { status: 500 }
    );
  }
}
