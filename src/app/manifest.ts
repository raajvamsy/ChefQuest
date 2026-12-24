import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ChefQuest",
    short_name: "ChefQuest",
    description: "Cook any dish one step at a time.",
    start_url: "/home",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f6b45",
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
