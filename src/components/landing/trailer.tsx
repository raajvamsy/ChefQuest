"use client";
import { useRef, useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The film is shot on white, so on this page the pan sits straight on the background. Nothing downloads until play. */
export function Trailer() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"ready" | "playing" | "ended">("ready");
  return (
    <div className="relative">
      <video ref={video} src="/film/chefquest.mp4" poster="/film/poster.jpg" width={1920} height={1080} preload="none" playsInline
        controls={state === "playing"} aria-label="ChefQuest film, 36 seconds, with sound" className="block aspect-video w-full"
        onEnded={() => { setState("ended"); video.current?.load(); }} />
      {state !== "playing" && (
        <Button size="xl" className="mt-4 md:absolute md:bottom-[4%] md:left-1/2 md:mt-0 md:-translate-x-1/2" icon={<Play size={22} fill="currentColor" aria-hidden />}
          onClick={() => { setState("playing"); void video.current?.play(); video.current?.focus(); }}>
          {state === "ended" ? "Watch again" : "Watch the film"}
        </Button>
      )}
    </div>
  );
}
