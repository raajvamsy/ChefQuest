"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** Greets by the time on the cook's own device, not the server's. */
export function Greeting({ name }: { name?: string }) {
  const hour = useSyncExternalStore(noop, () => new Date().getHours(), () => -1);
  const text = hour < 0 ? "" : hour < 5 ? "Late night craving?" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 22 ? "Good evening" : "Late night craving?";
  const late = text.endsWith("?");
  return <p className="min-h-5 text-sm text-mute">{text}{name && text && !late ? `, ${name}` : ""}</p>;
}
