import type { MetadataRoute } from "next";

/** Web app manifest: lets phones install FitEat and is the basis of the Android app (TWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FitEat: your food coach",
    short_name: "FitEat",
    description: "Eat the food you love, fix your sugar and weight, within your budget.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f3",
    theme_color: "#039855",
    lang: "en-IN",
    categories: ["health", "food", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Log a meal by voice", short_name: "Say it", url: "/meals?voice=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Today", url: "/dashboard", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Ask the coach", short_name: "Coach", url: "/companion", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
