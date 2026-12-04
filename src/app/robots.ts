import type { MetadataRoute } from "next";
import { siteUrl } from "@/data/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/books/*/read", "/ar/books/*/read"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
