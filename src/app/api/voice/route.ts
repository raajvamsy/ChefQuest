import { NextResponse } from "next/server";
import { transcribe, visionAvailable } from "@/server/ai";
import { langInfo } from "@/lib/languages";

export async function POST(req: Request) {
  if (!visionAvailable()) return NextResponse.json({ error: "Voice needs GEMINI_API_KEY" }, { status: 503 });
  const form = await req.formData();
  const file = form.get("audio");
  if (!(file instanceof Blob) || file.size > 2_000_000) return NextResponse.json({ error: "Bad audio" }, { status: 400 });
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  try {
    const text = await transcribe({ data, mimeType: file.type || "audio/webm" }, langInfo(String(form.get("lang") ?? "").slice(0, 2)).name);
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Could not transcribe" }, { status: 502 });
  }
}
