"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; text: string; action?: { label: string; onClick: () => void } };
const Ctx = createContext<(text: string, action?: Toast["action"]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const n = useRef(0);
  const show = useCallback((text: string, action?: Toast["action"]) => {
    const id = ++n.current;
    setItems((t) => [...t.slice(-1), { id, text, action }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-full bg-white px-5 py-2 text-base text-ink shadow-pop">
            <span>{t.text}</span>
            {t.action && <button className="min-h-11 font-semibold text-leaf" onClick={t.action.onClick}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
