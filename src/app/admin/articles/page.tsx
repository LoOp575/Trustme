import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ArticlesPageProps = { searchParams: Promise<{ created?: string }> };
const statusLabels: Record<string, string> = { draft: "Draft", published: "Terbit", archived: "Arsip" };
const kindLabels: Record<string, string> = { original: "Berita", curated: "Kurasi", analysis: "Analisis", investigation: "Investigasi" };

export default async function ArticlesPage({ searchParams }: ArticlesPageProps) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: articles, error } = await supabase.from("articles")
    .select("id, title, slug, status, kind, updated_at, published_at")
    .order("updated_at", { ascending: false }).limit(100);

  return (
    <div className="admin-content">
      <header className="admin-page-header">
        <div>
          <p className="admin-eyebrow">PENGELOLAAN KONTEN</p>
          <h1>Artikel</h1>
          <p>Kelola naskah, periksa status, dan siapkan publikasi.</p>
        </div>
        <Link className="admin-primary-link" href="/admin/articles/new">＋ Artikel baru</Link>
      </header>

      {params.created ? <p className="admin-notice" role="status">Draft berhasil dibuat. Naskah belum tampil di situs publik.</p> : null}
      {error ? <p className="admin-error" role="alert">Gagal memuat artikel. Periksa koneksi Supabase dan kebijakan akses database.</p> : null}

      <section className="admin-table-wrap">
        <div className="admin-table-heading"><h2>Semua naskah</h2><span>{articles?.length ?? 0} artikel terbaru</span></div>
        {articles && articles.length > 0 ? (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Judul</th><th>Jenis</th><th>Status</th><th>Diperbarui</th><th>Aksi</th></tr></thead>
              <tbody>
                {articles.map((article) => (
                  <tr key={article.id}>
                    <td><strong>{article.title}</strong><small>/{article.slug}</small></td>
                    <td>{kindLabels[article.kind] ?? article.kind}</td>
                    <td><span className={`admin-status status-${article.status}`}>{statusLabels[article.status] ?? article.status}</span></td>
                    <td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(article.updated_at))}</td>
                    <td><Link className="admin-row-link" href={`/admin/articles/${article.id}/edit`}>Buka naskah →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !error ? (
          <div className="admin-empty">
            <strong>Belum ada naskah.</strong>
            <p>Artikel yang kamu buat akan muncul di daftar ini sebagai draft.</p>
            <Link href="/admin/articles/new">Tulis artikel pertama →</Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
