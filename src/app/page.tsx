import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const sections = [
  { label: "Nasional", slug: "nasional" }, { label: "Politik", slug: "politik" },
  { label: "Ekonomi", slug: "ekonomi" }, { label: "Bisnis", slug: "bisnis" },
  { label: "Daerah", slug: "daerah" }, { label: "Teknologi", slug: "teknologi" },
  { label: "Investigasi", slug: "investigasi" }, { label: "Analisis", slug: "analisis" },
];

type PublishedArticle = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  kind: string;
  published_at: string;
  categories: { name: string; slug: string } | null;
  authors: { display_name: string } | null;
};

export default async function HomePage() {
  let articles: PublishedArticle[] = [];
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.from("articles")
      .select("id,title,slug,excerpt,kind,published_at,categories(name,slug),authors(display_name)")
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .limit(8);
    articles = (data ?? []) as unknown as PublishedArticle[];
  } catch {
    // Keep the public homepage available before Supabase is configured.
  }

  const featured = articles[0];
  const latest = featured ? articles.slice(1) : articles;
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
      <nav className="main-nav" aria-label="Navigasi utama">
        <Link href="/">Beranda</Link>
        {sections.map((section) => <Link href={`/kategori/${section.slug}`} key={section.slug}>{section.label}</Link>)}
      </nav>

      <section className="intro">
        <p className="eyebrow">RUANG REDAKSI</p>
        <h1>Berita yang bisa diperiksa. Analisis yang punya dasar.</h1>
        <p className="intro-copy">TrustMe menyiapkan ruang redaksi digital untuk berita independen, riset kebijakan, dan analisis berbasis sumber terbuka.</p>
      </section>

      {featured ? (
        <section className="featured-story" aria-labelledby="featured-heading">
          <div className="featured-copy">
            <p className="eyebrow">LAPORAN UTAMA · {featured.categories?.name ?? "TrustMe"}</p>
            <h2 id="featured-heading"><Link href={`/berita/${featured.slug}`}>{featured.title}</Link></h2>
            {featured.excerpt ? <p>{featured.excerpt}</p> : null}
            <div className="story-meta">
              <span>{featured.authors?.display_name ?? "Redaksi TrustMe"}</span>
              <span>{new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(featured.published_at))}</span>
            </div>
            <Link className="read-story" href={`/berita/${featured.slug}`}>Baca laporan →</Link>
          </div>
          <div className="featured-mark" aria-hidden="true"><span>TM</span><small>BERBASIS BUKTI</small></div>
        </section>
      ) : null}

      <section className="latest-section" aria-labelledby="latest-heading">
        <div className="section-heading">
          <div><p className="eyebrow">PUBLIKASI</p><h2 id="latest-heading">Berita terbaru</h2></div>
          <span className="section-rule" />
        </div>
        {articles.length === 0 ? (
          <div className="empty-state">
            <span className="empty-mark" aria-hidden="true">T</span>
            <h3>Belum ada artikel yang diterbitkan</h3>
            <p>Artikel akan tampil di sini setelah melewati pemeriksaan redaksi dan dilengkapi sumber yang dapat ditelusuri.</p>
          </div>
        ) : (
          <div className="story-grid">
            {latest.map((article) => (
              <article className="story-card" key={article.id}>
                <p className="eyebrow">{article.categories?.name ?? "TrustMe"} · {kindLabels[article.kind] ?? article.kind}</p>
                <h3><Link href={`/berita/${article.slug}`}>{article.title}</Link></h3>
                {article.excerpt ? <p>{article.excerpt}</p> : null}
                <div className="story-meta">
                  <span>{article.authors?.display_name ?? "Redaksi TrustMe"}</span>
                  <time dateTime={article.published_at}>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(article.published_at))}</time>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="site-footer">
        <strong>TRUSTME</strong><span>Independent News. Evidence First.</span>
        <span>© {new Date().getFullYear()} TrustMe. Semua hak dilindungi.</span>
      </footer>
    </main>
  );
}
