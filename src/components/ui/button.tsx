import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "light" | "haldi" | "danger";
type Size = "md" | "lg" | "xl";

const base = "inline-flex items-center justify-center gap-2 font-semibold select-none transition-colors disabled:opacity-50 disabled:pointer-events-none active:scale-[.98]";
const variants: Record<Variant, string> = {
  primary: "bg-leaf text-white hover:bg-leaf-dark",
  secondary: "bg-surface text-ink hover:bg-[#e2e8e4]",
  ghost: "text-leaf hover:bg-leaf-tint",
  light: "bg-white text-night hover:bg-[#f1f5f2]",
  haldi: "bg-haldi text-ink hover:bg-[#e3a600]",
  danger: "text-mirchi hover:bg-[#fbeeec]",
};
const sizes: Record<Size, string> = {
  md: "min-h-12 px-4 text-base rounded-ctl",
  lg: "min-h-14 px-5 text-lg rounded-ctl",
  xl: "min-h-16 px-6 text-xl rounded-[18px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

type BtnProps = ComponentProps<"button"> & { variant?: Variant; size?: Size; icon?: ReactNode; full?: boolean };
export function Button({ variant = "primary", size = "lg", icon, full, className = "", children, ...rest }: BtnProps) {
  return (
    <button className={buttonClass(variant, size, `${full ? "w-full" : ""} ${className}`)} {...rest}>
      {icon}{children}
    </button>
  );
}

type LinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: ReactNode; full?: boolean };
export function ButtonLink({ variant = "primary", size = "lg", icon, full, className = "", children, ...rest }: LinkProps) {
  return (
    <Link className={buttonClass(variant, size, `${full ? "w-full" : ""} ${className}`)} {...rest}>
      {icon}{children}
    </Link>
  );
}

type IconBtnProps = ComponentProps<"button"> & { label: string; tone?: "light" | "dark" | "plain" | "float" };
const tones = {
  plain: "text-ink hover:bg-surface",
  light: "bg-surface text-ink hover:bg-[#e2e8e4]",
  dark: "bg-night-2 text-white hover:bg-night-line",
  float: "bg-white text-ink shadow-[0_2px_8px_rgba(0,0,0,.18)]",
};
export function IconButton({ label, tone = "plain", className = "", children, ...rest }: IconBtnProps) {
  return (
    <button aria-label={label} title={label} className={`inline-grid place-items-center size-12 rounded-full transition-colors ${tones[tone]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function IconLink({ label, tone = "plain", className = "", children, ...rest }: ComponentProps<typeof Link> & { label: string; tone?: keyof typeof tones }) {
  return (
    <Link aria-label={label} title={label} className={`inline-grid place-items-center size-12 rounded-full transition-colors ${tones[tone]} ${className}`} {...rest}>
      {children}
    </Link>
  );
}
