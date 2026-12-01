import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MarkdownContent } from "@/components/markdown-content";

type ArticlePageProps = { params: Promise<{ slug: string }> };

async function getPublishedArticle(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("articles")
    .select("id,title,slug,excerpt,content_md,kind,published_at,seo_title,seo_description,canonical_url,categories(name,slug),authors(display_name)")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) return { title: "Artikel tidak ditemukan" };

  return {
    title: article.seo_title || article.title,
    description: article.seo_description || article.excerpt || undefined,
    alternates: {
      canonical: article.canonical_url || `/berita/${article.slug}`,
    },
    openGraph: {
      type: "article",
      title: article.seo_title || article.title,
      description: article.seo_description || article.excerpt || undefined,
      publishedTime: article.published_at || undefined,
    },
  };
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: sources } = await supabase.from("article_sources")
    .select("source_name,source_url,source_kind,verification,note")
    .eq("article_id", article.id)
    .in("verification", ["reviewed", "verified", "disputed"])
    .order("sort_order");

  const category = Array.isArray(article.categories) ? article.categories[0] : article.categories;
  const author = Array.isArray(article.authors) ? article.authors[0] : article.authors;
  const kindLabels: Record<string, string> = {
    original: "Berita", curated: "Kurasi", analysis: "Analisis", investigation: "Investigasi",
  };
  const verificationLabels: Record<string, string> = {
    reviewed: "Ditinjau redaksi", verified: "Terverifikasi", disputed: "Diperdebatkan",
  };
  const sourceKindLabels: Record<string, string> = {
    official_document: "Dokumen resmi", government_data: "Data pemerintah",
    interview: "Wawancara", media_report: "Laporan media", research: "Riset", other: "Lainnya",
  };

  const publishedAt = article.published_at
    ? new Date(article.published_at)
    : new Date();

  return (
    <main className="site-shell article-page">
      <div className="topline"><span>MEDIA INDEPENDEN INDONESIA</span><span>EDISI DIGITAL</span></div>
      <header className="masthead">
        <Link className="brand" href="/" aria-label="TrustMe beranda">TRUST<span>ME</span></Link>
        <p className="tagline">Independent News. Evidence First.</p>
      </header>
      <nav className="main-nav" aria-label="Navigasi utama">
        <Link href="/">Beranda</Link>
        <Link href={category?.slug ? `/kategori/${category.slug}` : "/"}>{category?.name || "Artikel"}</Link>
      </nav>

      <article className="article-layout">
        <header className="article-header">
          <p className="eyebrow">{category?.name || "TrustMe"} · {kindLabels[article.kind] ?? article.kind}</p>
          <h1>{article.title}</h1>
          {article.excerpt ? <p className="article-deck">{article.excerpt}</p> : null}
          <div className="article-byline">
            <strong>{author?.display_name || "Redaksi TrustMe"}</strong>
            <time dateTime={publishedAt.toISOString()}>
              {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(publishedAt)}
            </time>
          </div>
        </header>

        <MarkdownContent content={article.content_md || ""} />

        {sources && sources.length > 0 ? (
          <section className="article-sources" aria-labelledby="sources-heading">
            <p className="eyebrow">TRANSPARANSI</p>
            <h2 id="sources-heading">Sumber dan rujukan</h2>
            <ol>
              {sources.map((source, index) => (
                <li key={index}>
                  <a href={source.source_url} target="_blank" rel="noreferrer noopener">{source.source_name}</a>
                  <span>{sourceKindLabels[source.source_kind] ?? source.source_kind} · {verificationLabels[source.verification] ?? source.verification}</span>
                  {source.note ? <small>{source.note}</small> : null}
                </li>
              ))}
            </ol>
            <p className="article-source-note">Status verifikasi merupakan catatan proses editorial TrustMe. Pembaca tetap disarankan memeriksa dokumen sumber secara langsung.</p>
          </section>
        ) : null}
      </article>

      <footer className="site-footer">
        <strong>TRUSTME</strong><span>Independent News. Evidence First.</span>
        <span>© {new Date().getFullYear()} TrustMe. Semua hak dilindungi.</span>
      </footer>
    </main>
  );
}
