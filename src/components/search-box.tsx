"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mic, Search, Square } from "lucide-react";

type Rec = { start(): void; stop(): void; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; lang: string; interimResults: boolean };

/** The home screen's main control: type or say a dish. */
export function SearchBox({ defaultValue = "", autoFocus, locale = "en-IN" }: { defaultValue?: string; autoFocus?: boolean; locale?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [state, setState] = useState<"idle" | "listening" | "working">("idle");
  const [hint, setHint] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const media = useRef<MediaRecorder | null>(null);

  const go = (text: string) => {
    const t = text.trim();
    if (t) router.push(`/search?q=${encodeURIComponent(t)}`);
  };

  async function voice() {
    setHint(null);
    if (state === "listening") { rec.current?.stop(); media.current?.stop(); return; }
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (SR) {
      const r = new SR();
      r.lang = locale; r.interimResults = false;
      r.onresult = (e) => { const t = e.results[0][0].transcript; setQ(t); go(t); };
      r.onend = () => setState("idle");
      r.onerror = () => { setState("idle"); setHint("I didn't catch that. Try again, or type the dish."); };
      rec.current = r; setState("listening"); r.start();
      return;
    }
    // Fallback: record a few seconds and transcribe on the server.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setState("working");
        const blob = new Blob(chunks, { type: mr.mimeType });
        const fd = new FormData(); fd.append("audio", blob); fd.append("lang", locale);
        const res = await fetch("/api/voice", { method: "POST", body: fd }).catch(() => null);
        const data = res?.ok ? await res.json() : null;
        setState("idle");
        if (data?.text) { setQ(data.text); go(data.text); } else setHint("Voice search isn't available right now. Type the dish instead.");
      };
      media.current = mr; setState("listening"); mr.start();
      setTimeout(() => mr.state === "recording" && mr.stop(), 5000);
    } catch {
      setHint("Allow the microphone to search by voice, or type the dish.");
    }
  }

  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); go(q); }}>
      <label htmlFor="q" className="sr-only">Search for a dish</label>
      <div className="flex h-14 items-center gap-3 rounded-full border-2 border-transparent bg-surface pl-5 pr-1.5 focus-within:border-leaf focus-within:bg-white">
        <Search size={22} className="shrink-0 text-mute" aria-hidden />
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} enterKeyHint="search" autoComplete="off"
          placeholder={state === "listening" ? "Listening…" : "Dish name, like pulusu"}
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-mute" />
        <button type="button" onClick={voice} aria-label={state === "listening" ? "Stop listening" : "Search by voice"} aria-pressed={state === "listening"}
          className={`grid size-11 shrink-0 place-items-center rounded-full text-white shadow-cta ${state === "listening" ? "bg-mirchi" : "bg-leaf hover:bg-leaf-dark"}`}>
          {state === "working" ? <Loader2 className="animate-spin" size={22} /> : state === "listening" ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}
        </button>
      </div>
      {hint && <p role="status" className="mt-2 text-sm text-mute">{hint}</p>}
    </form>
  );
}
