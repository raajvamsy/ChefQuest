import { NextResponse } from "next/server";
import { z } from "zod";
import { checkStepPhoto, visionAvailable } from "@/server/ai";

const Body = z.object({ step: z.string().min(3).max(800), image: z.string().startsWith("data:image/").max(4_000_000) });

export async function POST(req: Request) {
  if (!visionAvailable()) return NextResponse.json({ error: "Photo checks need GEMINI_API_KEY" }, { status: 503 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const [head, data] = parsed.data.image.split(",");
  const mimeType = head.slice(5, head.indexOf(";")) || "image/jpeg";
  try {
    return NextResponse.json(await checkStepPhoto(parsed.data.step, { data, mimeType }));
  } catch {
    return NextResponse.json({ error: "Could not check the photo" }, { status: 502 });
  }
}
