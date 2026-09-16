import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.siteName,
    short_name: "Monica",
    description: SITE.description,
    start_url: "/",
    display: "standalone",
    background_color: "#F7F9FA",
    theme_color: "#286A9B",
    lang: "it-CH",
  };
}
