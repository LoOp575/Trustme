import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  const supabase = await createSupabaseServerClient();

  const [all, drafts, published, categories] = await Promise.all([
    supabase.from("articles").select("id", { count: "exact", head: true }),
    supabase.from("articles").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("articles").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("categories").select("id", { count: "exact", head: true }).eq("is_active", true),
  ]);

  const stats = [
    { label: "Total artikel", value: all.count ?? 0, note: "Semua status" },
    { label: "Draft", value: drafts.count ?? 0, note: "Belum diterbitkan" },
    { label: "Terbit", value: published.count ?? 0, note: "Tayang ke publik" },
    { label: "Kategori aktif", value: categories.count ?? 0, note: "Rubrik redaksi" },
  ];

  return (
    <div className="admin-content">
      <header className="admin-page-header">
        <div>
          <p className="admin-eyebrow">TRUSTME / WORKSPACE</p>
          <h1>Ringkasan redaksi</h1>
          <p>Kontrol naskah dan publikasi dalam satu tempat.</p>
        </div>
        <Link className="admin-primary-link" href="/admin/articles/new">＋ Tulis artikel</Link>
      </header>

      <section className="admin-stat-grid" aria-label="Statistik redaksi">
        {stats.map((stat) => (
          <article className="admin-stat-card" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <small>{stat.note}</small>
          </article>
        ))}
      </section>

      <section className="admin-welcome">
        <div>
          <p className="admin-eyebrow">LANGKAH BERIKUTNYA</p>
          <h2>Mulai dari informasi yang bisa diperiksa.</h2>
          <p>
            Setiap artikel TrustMe sebaiknya memiliki sumber yang jelas,
            status verifikasi, dan catatan koreksi bila diperlukan.
          </p>
        </div>
        <Link href="/admin/articles">Buka daftar artikel →</Link>
      </section>
    </div>
  );
}
