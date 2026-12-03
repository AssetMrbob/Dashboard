import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "Mr.BOB Creative Dashboard", short_name: "Creative",
    description: "Workspace internal Creative Marketing Mr.BOB",
    lang: "id", start_url: "/", scope: "/", display: "standalone",
    background_color: "#F4F6F8", theme_color: "#0C819D",
    icons: [{ src: "/pwa-icon.png", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
