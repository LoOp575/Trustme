import type { MetadataRoute } from "next";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";
  const base = siteUrl.replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [{
    url: base,
    lastModified: new Date(),
    changeFrequency: "hourly",
    priority: 1,
  }];

  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.from("articles")
      .select("slug,updated_at,published_at")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(5000);

    for (const article of data ?? []) {
      entries.push({
        url: `${base}/berita/${article.slug}`,
        lastModified: new Date(article.updated_at || article.published_at),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    // Return the valid base sitemap while the database is not configured.
  }

  return entries;
}
