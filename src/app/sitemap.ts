import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://motivecho.com";
  const now = new Date();

  const routes = [
    "",
    "/features",
    "/pricing",
    "/about",
    "/contact",
    "/changelog",
    "/careers",
    "/privacy",
    "/terms",
    "/login",
    "/signup",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route.startsWith("/features") || route.startsWith("/pricing") ? 0.8 : 0.5,
  }));
}
