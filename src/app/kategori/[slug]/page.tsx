import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type CategoryPageProps = { params: Promise<{ slug: string }> };

async function getCategory(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("categories")
    .select("id,name,slug,description")
    .eq("slug", slug).eq("is_active", true).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) return { title: "Kategori tidak ditemukan" };
  return {
    title: category.name,
    description: category.description || `Berita dan analisis TrustMe pada kategori ${category.name}.`,
    alternates: { canonical: `/kategori/${category.slug}` },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();

  const supabase = await createSupabaseServerClient();
  const { data: articles } = await supabase.from("articles")
    .select("id,title,slug,excerpt,kind,published_at,authors(display_name)")
    .eq("category_id", category.id)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(40);

  const kindLabels: Record<string, string> = {
    original: "Berita", curated: "Kurasi", analysis: "Analisis", investigation: "Investigasi",
  };

  return (
    <main className="site-shell">
      <div className="topline"><span>MEDIA INDEPENDEN INDONESIA</span><span>EDISI DIGITAL</span></div>
      <header className="masthead">
        <Link className="brand" href="/" aria-label="TrustMe beranda">TRUST<span>ME</span></Link>
        <p className="tagline">Independent News. Evidence First.</p>
      </header>
      <nav className="main-nav" aria-label="Navigasi utama"><Link href="/">Beranda</Link><span>{category.name}</span></nav>

      <section className="category-header">
        <p className="eyebrow">RUBRIK TRUSTME</p>
        <h1>{category.name}</h1>
        {category.description ? <p>{category.description}</p> : <p>Berita, dokumen, dan analisis yang berkaitan dengan {category.name.toLowerCase()}.</p>}
      </section>

      {articles && articles.length > 0 ? (
        <section className="story-grid category-story-grid" aria-label={`Artikel kategori ${category.name}`}>
          {articles.map((article) => {
            const author = Array.isArray(article.authors) ? article.authors[0] : article.authors;
            return (
              <article className="story-card" key={article.id}>
                <p className="eyebrow">{kindLabels[article.kind] ?? article.kind}</p>
                <h2><Link href={`/berita/${article.slug}`}>{article.title}</Link></h2>
                {article.excerpt ? <p>{article.excerpt}</p> : null}
                <div className="story-meta">
                  <span>{author?.display_name ?? "Redaksi TrustMe"}</span>
                  <time dateTime={article.published_at}>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(article.published_at))}</time>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="empty-state"><span className="empty-mark" aria-hidden="true">T</span><h3>Belum ada artikel di rubrik ini</h3><p>Artikel akan muncul setelah redaksi menerbitkan naskah yang relevan.</p></div>
      )}

      <footer className="site-footer"><strong>TRUSTME</strong><span>Independent News. Evidence First.</span><span>© {new Date().getFullYear()} TrustMe. Semua hak dilindungi.</span></footer>
    </main>
  );
}
