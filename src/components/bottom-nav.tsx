"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, CookingPot, ShoppingBasket, UserRound } from "lucide-react";

const items = [
  { href: "/home", label: "Cook", Icon: CookingPot, match: ["/home", "/search", "/pantry", "/cook-with"] },
  { href: "/saved", label: "Saved", Icon: Bookmark, match: ["/saved"] },
  { href: "/grocery", label: "Grocery", Icon: ShoppingBasket, match: ["/grocery"] },
  { href: "/profile", label: "Profile", Icon: UserRound, match: ["/profile"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="safe-b fixed inset-x-0 bottom-0 z-40 bg-white/95 shadow-[0_-6px_24px_-8px_rgb(39_45_47/0.14)] backdrop-blur lg:inset-y-0 lg:left-0 lg:right-auto lg:w-60 lg:border-r lg:border-line lg:bg-white lg:px-4 lg:pt-8 lg:shadow-none">
      <Link href="/" className="hidden px-3 py-1 font-display text-2xl font-bold leading-normal lg:block">Chef<span className="text-leaf">Quest</span></Link>
      <ul className="mx-auto flex max-w-xl px-2 lg:mt-8 lg:flex-col lg:gap-1 lg:px-0">
        {items.map(({ href, label, Icon, match }) => {
          const on = match.some((m) => path === m || path.startsWith(m + "/"));
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-cap lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-full lg:px-3 lg:text-base ${on ? "font-bold text-leaf lg:bg-leaf-tint" : "font-medium text-mute lg:hover:bg-surface"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full lg:w-auto ${on ? "bg-leaf-tint" : ""}`}><Icon size={22} strokeWidth={on ? 2.4 : 2} aria-hidden /></span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
