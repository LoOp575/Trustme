import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createArticleAction } from "../actions";

type NewArticlePageProps = { searchParams: Promise<{ error?: string }> };
const errorMessages: Record<string, string> = {
  validation: "Periksa judul, ringkasan, dan panjang naskah. Judul minimal 5 karakter.",
  category: "Kategori yang dipilih tidak tersedia. Muat ulang halaman dan coba lagi.",
  save: "Draft gagal disimpan. Periksa koneksi database dan hak akses pemilik.",
};

export default async function NewArticlePage({ searchParams }: NewArticlePageProps) {
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: categories } = await supabase.from("categories").select("id, name")
    .eq("is_active", true).order("sort_order");

  return (
    <div className="admin-content admin-editor-content">
      <header className="admin-page-header">
        <div>
          <p className="admin-eyebrow">RUANG PENULISAN</p>
          <h1>Tulis artikel</h1>
          <p>Simpan naskah terlebih dahulu. Penerbitan akan menjadi langkah terpisah.</p>
        </div>
        <Link className="admin-back-link" href="/admin/articles">← Daftar artikel</Link>
      </header>

      {params.error && errorMessages[params.error] ? <p className="admin-error" role="alert">{errorMessages[params.error]}</p> : null}

      <form action={createArticleAction} className="admin-editor-form" noValidate>
        <div className="admin-editor-main">
          <label htmlFor="title">Judul artikel</label>
          <input id="title" name="title" required minLength={5} maxLength={180} placeholder="Tulis judul yang jelas dan spesifik" />
          <label htmlFor="excerpt">Ringkasan</label>
          <textarea id="excerpt" name="excerpt" rows={3} maxLength={320} placeholder="Ringkasan singkat untuk halaman depan dan mesin pencari" />
          <label htmlFor="content_md">Isi naskah</label>
          <textarea id="content_md" name="content_md" rows={18} maxLength={100000} placeholder="Tulis isi artikel di sini. Markdown sederhana dapat digunakan." />
          <small className="admin-field-help">Maksimal 100.000 karakter. Editor visual dan unggah gambar akan ditambahkan pada tahap berikutnya.</small>
        </div>

        <aside className="admin-editor-side">
          <div className="admin-editor-card">
            <h2>Pengaturan naskah</h2>
            <label htmlFor="kind">Jenis artikel</label>
            <select id="kind" name="kind" defaultValue="original">
              <option value="original">Berita / original</option><option value="curated">Kurasi</option>
              <option value="analysis">Analisis</option><option value="investigation">Investigasi</option>
            </select>
            <label htmlFor="category_id">Kategori</label>
            <select id="category_id" name="category_id" defaultValue="">
              <option value="">Pilih kategori</option>
              {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <div className="admin-draft-note"><strong>Status: Draft</strong><p>Naskah hanya terlihat oleh pemilik redaksi sampai diterbitkan.</p></div>
            <button type="submit" className="admin-save-button">Simpan sebagai draft</button>
          </div>
        </aside>
      </form>
    </div>
  );
}
