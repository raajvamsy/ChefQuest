import { Bean, CakeSlice, Coffee, CookingPot, Cookie, Disc3, Drumstick, Egg, Fish, Flame, Leaf, Milk, Salad, Soup, UtensilsCrossed, Wheat, type LucideIcon } from "lucide-react";
import { dishType, type DishType } from "@/lib/dish-type";

const LOOK: Record<DishType, { icon: LucideIcon; bg: string; fg: string; label: string }> = {
  biryani: { icon: CookingPot, bg: "#fff4e5", fg: "#a85a00", label: "Rice" },
  rice: { icon: CookingPot, bg: "#fff4e5", fg: "#a85a00", label: "Rice" },
  dosa: { icon: Disc3, bg: "#fff8e8", fg: "#9a6a00", label: "Breakfast" },
  bread: { icon: Wheat, bg: "#fff8e8", fg: "#9a6a00", label: "Bread" },
  dal: { icon: Bean, bg: "#fff6dc", fg: "#8a6200", label: "Dal" },
  curry: { icon: Soup, bg: "#fff3ee", fg: "#cf4520", label: "Curry" },
  fry: { icon: Flame, bg: "#edf7f0", fg: "#1a6b3f", label: "Sabzi" },
  soup: { icon: Soup, bg: "#fff3ee", fg: "#cf4520", label: "Soup" },
  chutney: { icon: Leaf, bg: "#edf7f0", fg: "#1a6b3f", label: "Chutney" },
  sweet: { icon: CakeSlice, bg: "#fdf0f4", fg: "#b03a62", label: "Sweet" },
  snack: { icon: Cookie, bg: "#fff4e5", fg: "#a85a00", label: "Snack" },
  egg: { icon: Egg, bg: "#fff8e8", fg: "#9a6a00", label: "Egg" },
  chicken: { icon: Drumstick, bg: "#fff3ee", fg: "#cf4520", label: "Chicken" },
  fish: { icon: Fish, bg: "#eef5fb", fg: "#2b6496", label: "Fish" },
  paneer: { icon: Milk, bg: "#fdf4e8", fg: "#8a5a2b", label: "Paneer" },
  salad: { icon: Salad, bg: "#edf7f0", fg: "#1a6b3f", label: "Salad" },
  drink: { icon: Coffee, bg: "#f6f0ea", fg: "#7a5235", label: "Drink" },
  dish: { icon: UtensilsCrossed, bg: "#f4f4f8", fg: "#4a5257", label: "" },
};

/**
 * The dish's photo. With none (no Pexels key yet, or nothing found), a card drawn for the kind of dish,
 * in its own colour, so no recipe ever shows a blank grey box.
 */
export function RecipeImage({ src, alt, title, className = "", priority, small }: { src?: string | null; alt: string; title?: string; className?: string; priority?: boolean; small?: boolean }) {
  if (!src) {
    const look = LOOK[dishType(title ?? alt ?? "")];
    const Icon = look.icon;
    return (
      <div role="img" aria-label={alt || title || "Dish"} className={`relative grid place-items-center overflow-hidden ${className}`} style={{ backgroundColor: look.bg, color: look.fg }}>
        <svg aria-hidden className="absolute inset-0 size-full opacity-[0.10]" preserveAspectRatio="none">
          <defs><pattern id="cq-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="currentColor" /></pattern></defs>
          <rect width="100%" height="100%" fill="url(#cq-dots)" />
        </svg>
        {small ? <Icon size={28} strokeWidth={1.8} className="relative" aria-hidden /> : (
          <span className="relative flex flex-col items-center gap-2">
            <span className="grid size-16 place-items-center rounded-full bg-white/80 shadow-[0_4px_14px_-6px_rgb(39_45_47/0.25)]"><Icon size={30} strokeWidth={1.8} aria-hidden /></span>
            {look.label && <span className="text-cap font-semibold">{look.label}</span>}
          </span>
        )}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`object-cover bg-surface ${className}`} />;
}
