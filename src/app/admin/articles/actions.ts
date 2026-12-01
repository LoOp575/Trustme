"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const allowedKinds = ["original", "curated", "analysis", "investigation"] as const;

function makeSlug(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 110) || "artikel";
}

export async function createArticleAction(formData: FormData) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.app_metadata?.role !== "owner") redirect("/login?error=unauthorized");

  const title = String(formData.get("title") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const content = String(formData.get("content_md") ?? "");
  const kindValue = String(formData.get("kind") ?? "original");
  const categoryId = String(formData.get("category_id") ?? "").trim();

  if (title.length < 5 || title.length > 180 || excerpt.length > 320 || content.length > 100000) {
    redirect("/admin/articles/new?error=validation");
  }

  const kind = allowedKinds.includes(kindValue as (typeof allowedKinds)[number]) ? kindValue : "original";
  let validCategoryId: string | null = null;

  if (categoryId) {
    const { data: category } = await supabase.from("categories").select("id")
      .eq("id", categoryId).eq("is_active", true).maybeSingle();
    if (!category) redirect("/admin/articles/new?error=category");
    validCategoryId = category.id;
  }

  const { data: author } = await supabase.from("authors").select("id")
    .eq("slug", "redaksi-trustme").maybeSingle();

  const baseSlug = makeSlug(title);
  let slug = baseSlug;
  let suffix = 2;

  while (true) {
    const { data: existing } = await supabase.from("articles").select("id").eq("slug", slug).maybeSingle();
    if (!existing) break;
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const { data: article, error } = await supabase.from("articles").insert({
    title, slug, excerpt: excerpt || null, content_md: content, status: "draft", kind,
    category_id: validCategoryId, author_id: author?.id ?? null,
    created_by: user.id, updated_by: user.id,
  }).select("id").single();

  if (error || !article) redirect("/admin/articles/new?error=save");

  revalidatePath("/admin");
  revalidatePath("/admin/articles");
  redirect(`/admin/articles?created=1&id=${article.id}`);
}
