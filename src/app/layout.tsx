import type { Metadata, Viewport } from "next";
import {
  Baloo_2, Figtree, Noto_Sans_Bengali, Noto_Sans_Devanagari, Noto_Sans_Gujarati, Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada, Noto_Sans_Malayalam, Noto_Sans_Tamil, Noto_Sans_Telugu,
} from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ToastProvider } from "@/components/ui/toast";
import { RegisterSW } from "@/components/register-sw";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const baloo = Baloo_2({ subsets: ["latin", "devanagari"], weight: ["600", "700", "800"], variable: "--font-baloo", display: "swap" });

// One Noto Sans per Indian script recipes can be written in. Not preloaded: a browser only
// downloads a script's font when the page actually shows that script.
const deva = Noto_Sans_Devanagari({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-deva" });
const telu = Noto_Sans_Telugu({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-telu" });
const taml = Noto_Sans_Tamil({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-taml" });
const knda = Noto_Sans_Kannada({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-knda" });
const mlym = Noto_Sans_Malayalam({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-mlym" });
const beng = Noto_Sans_Bengali({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-beng" });
const gujr = Noto_Sans_Gujarati({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-gujr" });
const guru = Noto_Sans_Gurmukhi({ weight: "variable", display: "swap", preload: false, adjustFontFallback: false, variable: "--font-guru" });
const scripts = [deva, telu, taml, knda, mlym, beng, gujr, guru];

export const metadata: Metadata = {
  // Share pictures must load from the working address. Change this when chefquest.in points at the site.
  metadataBase: new URL("https://chef-quest.vercel.app"),
  title: { default: "ChefQuest", template: "%s · ChefQuest" },
  description: "Say a dish or what is in your fridge. ChefQuest gives you the recipe, walks you through each step with timers, and builds your grocery list.",
  applicationName: "ChefQuest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "ChefQuest" },
  formatDetection: { telephone: false },
  icons: { icon: "/icon-192x192.png", apple: "/icon-192x192.png" },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={[figtree.variable, baloo.variable, ...scripts.map((f) => f.variable)].join(" ")}>
      <body className="antialiased">
        <ToastProvider>{children}</ToastProvider>
        <RegisterSW />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
