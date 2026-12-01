"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const allowedKinds = ["original", "curated", "analysis", "investigation"] as const;
const allowedSourceKinds = ["official_document", "government_data", "interview", "media_report", "research", "other"] as const;
const allowedVerification = ["unverified", "reviewed", "verified", "disputed"] as const;

async function requireOwner() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.app_metadata?.role !== "owner") redirect("/login?error=unauthorized");
  return { supabase, user };
}

function makeSlug(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 110) || "artikel";
}

function safeHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function refreshArticle(articleId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${articleId}/edit`);
  revalidatePath("/");
}

export async function createArticleAction(formData: FormData) {
  const { supabase, user } = await requireOwner();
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
  refreshArticle(article.id);
  redirect(`/admin/articles/${article.id}/edit?saved=created`);
}

export async function updateArticleAction(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const content = String(formData.get("content_md") ?? "");
  const kindValue = String(formData.get("kind") ?? "original");
  const categoryId = String(formData.get("category_id") ?? "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(articleId) || title.length < 5 || title.length > 180 ||
      excerpt.length > 320 || content.length > 100000) {
    redirect("/admin/articles?error=validation");
  }

  const kind = allowedKinds.includes(kindValue as (typeof allowedKinds)[number]) ? kindValue : "original";
  let validCategoryId: string | null = null;
  if (categoryId) {
    const { data: category } = await supabase.from("categories").select("id")
      .eq("id", categoryId).eq("is_active", true).maybeSingle();
    if (!category) redirect(`/admin/articles/${articleId}/edit?error=category`);
    validCategoryId = category.id;
  }

  const { data: article, error } = await supabase.from("articles").update({
    title, excerpt: excerpt || null, content_md: content, kind,
    category_id: validCategoryId, updated_by: user.id,
  }).eq("id", articleId).eq("status", "draft").select("id").maybeSingle();

  if (error || !article) redirect(`/admin/articles/${articleId}/edit?error=save`);
  refreshArticle(articleId);
  redirect(`/admin/articles/${articleId}/edit?saved=updated`);
}

export async function addArticleSourceAction(formData: FormData) {
  const { supabase } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  const sourceName = String(formData.get("source_name") ?? "").trim();
  const sourceUrl = safeHttpUrl(String(formData.get("source_url") ?? "").trim());
  const sourceKindValue = String(formData.get("source_kind") ?? "other");
  const note = String(formData.get("note") ?? "").trim();

  if (!/^[0-9a-f-]{36}$/i.test(articleId) || sourceName.length < 2 || sourceName.length > 180 ||
      !sourceUrl || note.length > 1000) {
    redirect(`/admin/articles/${articleId}/edit?error=source`);
  }

  const sourceKind = allowedSourceKinds.includes(sourceKindValue as (typeof allowedSourceKinds)[number])
    ? sourceKindValue : "other";

  const { data: article } = await supabase.from("articles").select("id,status")
    .eq("id", articleId).maybeSingle();
  if (!article || article.status !== "draft") redirect(`/admin/articles/${articleId}/edit?error=locked`);

  const { error } = await supabase.from("article_sources").insert({
    article_id: articleId, source_name: sourceName, source_url: sourceUrl,
    source_kind: sourceKind, verification: "unverified", note: note || null,
    accessed_at: new Date().toISOString(),
  });

  if (error) redirect(`/admin/articles/${articleId}/edit?error=source-save`);
  refreshArticle(articleId);
  redirect(`/admin/articles/${articleId}/edit?saved=source`);
}

export async function updateSourceVerificationAction(formData: FormData) {
  const { supabase } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  const sourceId = String(formData.get("source_id") ?? "");
  const stateValue = String(formData.get("verification") ?? "unverified");

  if (!/^[0-9a-f-]{36}$/i.test(articleId) || !/^[0-9a-f-]{36}$/i.test(sourceId)) {
    redirect("/admin/articles?error=source");
  }
  const verification = allowedVerification.includes(stateValue as (typeof allowedVerification)[number])
    ? stateValue : "unverified";

  const { data: article } = await supabase.from("articles").select("status")
    .eq("id", articleId).maybeSingle();
  if (!article || article.status !== "draft") redirect(`/admin/articles/${articleId}/edit?error=locked`);

  const { error } = await supabase.from("article_sources").update({ verification })
    .eq("id", sourceId).eq("article_id", articleId);
  if (error) redirect(`/admin/articles/${articleId}/edit?error=source-save`);
  refreshArticle(articleId);
  redirect(`/admin/articles/${articleId}/edit?saved=verification`);
}

export async function deleteArticleSourceAction(formData: FormData) {
  const { supabase } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  const sourceId = String(formData.get("source_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(articleId) || !/^[0-9a-f-]{36}$/i.test(sourceId)) {
    redirect("/admin/articles?error=source");
  }

  const { data: article } = await supabase.from("articles").select("status").eq("id", articleId).maybeSingle();
  if (!article || article.status !== "draft") redirect(`/admin/articles/${articleId}/edit?error=locked`);

  const { error } = await supabase.from("article_sources").delete().eq("id", sourceId).eq("article_id", articleId);
  if (error) redirect(`/admin/articles/${articleId}/edit?error=source-save`);
  refreshArticle(articleId);
  redirect(`/admin/articles/${articleId}/edit?saved=source-removed`);
}

export async function publishArticleAction(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(articleId)) redirect("/admin/articles?error=article");

  const { data: article } = await supabase.from("articles")
    .select("id,title,excerpt,content_md,status").eq("id", articleId).maybeSingle();
  if (!article || article.status !== "draft") redirect(`/admin/articles/${articleId}/edit?error=locked`);

  const { data: sources, error: sourceError } = await supabase.from("article_sources")
    .select("id,verification").eq("article_id", articleId);
  if (sourceError || !sources || sources.length === 0 || !sources.some((source) => source.verification === "verified")) {
    redirect(`/admin/articles/${articleId}/edit?error=source-required`);
  }

  if (article.title.length < 5 || (article.excerpt ?? "").trim().length < 20 ||
      article.content_md.trim().length < 120) {
    redirect(`/admin/articles/${articleId}/edit?error=content-required`);
  }

  const { data: publishedArticle, error } = await supabase.from("articles").update({
    status: "published", published_at: new Date().toISOString(), updated_by: user.id,
  }).eq("id", articleId).eq("status", "draft").select("id").maybeSingle();

  if (error || !publishedArticle) redirect(`/admin/articles/${articleId}/edit?error=publish`);
  refreshArticle(articleId);
  redirect(`/admin/articles/${articleId}/edit?saved=published`);
}

export async function archiveArticleAction(formData: FormData) {
  const { supabase, user } = await requireOwner();
  const articleId = String(formData.get("article_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(articleId)) redirect("/admin/articles");

  const { data: archivedArticle, error } = await supabase.from("articles").update({
    status: "archived", updated_by: user.id,
  }).eq("id", articleId).eq("status", "published").select("id").maybeSingle();

  if (error || !archivedArticle) redirect(`/admin/articles/${articleId}/edit?error=archive`);
  refreshArticle(articleId);
  redirect("/admin/articles?saved=archived");
}
