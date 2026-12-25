"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Pause } from "lucide-react";

const FRAMES = 25;
const src = (n: number) => `/film/pan/${String(n).padStart(2, "0")}.webp`;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

const TITLES = ["One step on the screen.", "Not sure it’s done? Show the pan.", "Now it looks right."];

/** Scrolling cooks the onions. One thing on screen at a time: the step, then the first photo answer, then the second. */
export function CookScene() {
  const box = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState(0);
  const [left, setLeft] = useState(600);

  useEffect(() => {
    const el = box.current;
    const ctx = canvas.current?.getContext("2d");
    if (!el || !ctx) return;
    const pics: HTMLImageElement[] = [];
    let raf = 0;
    let drawn = -1;

    const paint = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - innerHeight));
      setStage(p < 0.34 ? 0 : p < 0.67 ? 1 : 2);
      setLeft(600 - Math.round((clamp(p / 0.34) * 360) / 10) * 10);
      // Pale by the first photo, golden by the second.
      const cook = p < 0.34 ? (p / 0.34) * 0.5 : p < 0.5 ? 0.5 : 0.5 + clamp((p - 0.5) / 0.17) * 0.5;
      let n = Math.round(cook * (FRAMES - 1));
      while (n > 0 && !(pics[n]?.complete && pics[n].naturalWidth)) n--;
      if (n !== drawn && pics[n]?.complete && pics[n].naturalWidth) { ctx.drawImage(pics[n], 0, 0); drawn = n; }
    };
    const queue = () => { raf ||= requestAnimationFrame(paint); };

    // Fetch the pictures only when the scene is getting close.
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      for (let n = 0; n < FRAMES; n++) { const i = new Image(); i.onload = queue; i.src = src(n); pics.push(i); }
    }, { rootMargin: "800px" });
    near.observe(el);
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    queue();
    return () => { near.disconnect(); cancelAnimationFrame(raf); removeEventListener("scroll", queue); removeEventListener("resize", queue); };
  }, []);

  const show = (n: number) => `col-start-1 row-start-1 transition-opacity duration-300 ${stage === n ? "opacity-100" : "opacity-0"}`;

  return (
    <section ref={box} id="how" className="h-[340vh]" aria-label="How cooking with ChefQuest works">
      <div className="sticky top-0 flex h-svh flex-col items-center justify-center gap-4 overflow-hidden px-5 md:gap-8 short:gap-2">
        <div className="grid w-full max-w-5xl text-center">
          {TITLES.map((t, n) => <h2 key={t} className={`text-balance text-3xl md:text-[56px] md:leading-[1.05] short:text-2xl ${show(n)}`}>{t}</h2>)}
        </div>
        <div className="grid w-full max-w-7xl items-center gap-2 md:grid-cols-[1.7fr_1fr] md:gap-8">
          {/* The pan leaves the frame on the right on phones, the way it would on a small stove. */}
          <canvas ref={canvas} width={1200} height={675} role="img" aria-label="Sliced onions in a pan, turning from pale to golden brown" className="w-[125%] max-w-none md:w-full" />
          <div className="grid items-center">
            <div className={show(0)}>
              <div className="rounded-card bg-white p-5 shadow-pop md:p-6 short:p-4">
                <p className="text-sm font-bold text-leaf">Step 3 of 7</p>
                <p className="mt-1 font-display text-2xl font-semibold leading-snug md:text-step short:text-xl">Add the onions and fry until deep golden brown.</p>
                <div className="mt-4 flex items-center gap-4 rounded-card border-2 border-leaf bg-leaf-tint p-4 short:p-2">
                  <span className="grid size-14 shrink-0 place-items-center rounded-full bg-leaf text-white"><Pause size={24} fill="currentColor" aria-hidden /></span>
                  <div><p className="text-sm font-semibold text-mute">Fry the onions</p><p className="font-display text-timer font-bold tabular">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p></div>
                </div>
              </div>
            </div>
            <div className={show(1)}>
              <div className="rounded-card bg-warn-tint p-6 text-lg md:p-8">
                <b className="block font-display text-2xl text-warn">Not quite yet</b>
                <p className="mt-2">The onions are still pale. Give it 2 more minutes, until they turn deep golden brown.</p>
              </div>
            </div>
            <div className={show(2)}>
              <div className="rounded-card bg-good-tint p-6 text-lg md:p-8">
                <b className="flex items-center gap-2 font-display text-2xl text-good"><Check size={26} strokeWidth={3} aria-hidden />Looks right</b>
                <p className="mt-2">Deep golden brown and even. Go on to the next step.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
