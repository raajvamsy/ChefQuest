"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, CookingPot, ShoppingBasket, UserRound } from "lucide-react";

const items = [
  { href: "/home", label: "Cook", Icon: CookingPot, match: ["/home", "/search", "/pantry"] },
  { href: "/saved", label: "Saved", Icon: Bookmark, match: ["/saved"] },
  { href: "/grocery", label: "Grocery", Icon: ShoppingBasket, match: ["/grocery"] },
  { href: "/profile", label: "Profile", Icon: UserRound, match: ["/profile"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="safe-b fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur">
      <ul className="mx-auto flex max-w-xl px-2">
        {items.map(({ href, label, Icon, match }) => {
          const on = match.some((m) => path === m || path.startsWith(m + "/"));
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-cap ${on ? "font-bold text-leaf" : "font-medium text-mute"}`}>
                <Icon size={24} strokeWidth={on ? 2.4 : 2} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
