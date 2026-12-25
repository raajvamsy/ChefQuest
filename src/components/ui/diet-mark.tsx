import type { Diet } from "@/server/db/schema";
import { dietLabel } from "@/lib/recipe-utils";

/** The Indian food-label marks: green square with a dot (veg), red-brown square with a triangle (non-veg). Egg uses amber. */
export function DietMark({ diet, size = 18, label = false }: { diet: Diet; size?: number; label?: boolean }) {
  const color = diet === "veg" ? "var(--color-veg)" : diet === "egg" ? "var(--color-egg)" : "var(--color-mirchi)";
  const mark = (
    <span
      role={label ? undefined : "img"}
      aria-label={label ? undefined : dietLabel[diet]}
      className="inline-grid place-items-center shrink-0 rounded-[3px]"
      style={{ width: size, height: size, border: `2px solid ${color}` }}
    >
      {diet === "non-veg" ? (
        <span style={{ width: 0, height: 0, borderLeft: `${size * 0.28}px solid transparent`, borderRight: `${size * 0.28}px solid transparent`, borderBottom: `${size * 0.44}px solid ${color}` }} />
      ) : (
        <span className="rounded-full" style={{ width: size * 0.44, height: size * 0.44, background: color }} />
      )}
    </span>
  );
  if (!label) return mark;
  return <span className="inline-flex items-center gap-2">{mark}<span>{dietLabel[diet]}</span></span>;
}
