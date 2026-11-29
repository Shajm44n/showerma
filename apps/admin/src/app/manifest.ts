import type { MetadataRoute } from "next";

/** Lets the team install FitEat Admin on a phone; also the basis of its Android app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FitEat Admin",
    short_name: "FitEat Admin",
    description: "How people use FitEat: features, retention and what they type.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f5",
    theme_color: "#1d2939",
    lang: "en-IN",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
