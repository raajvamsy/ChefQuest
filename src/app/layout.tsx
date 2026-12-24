import type { Metadata, Viewport } from "next";
import { Baloo_2, Figtree } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ToastProvider } from "@/components/ui/toast";
import { RegisterSW } from "@/components/register-sw";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-baloo", display: "swap" });

export const metadata: Metadata = {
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
    <html lang="en" className={`${figtree.variable} ${baloo.variable}`}>
      <body className="antialiased">
        <ToastProvider>{children}</ToastProvider>
        <RegisterSW />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
