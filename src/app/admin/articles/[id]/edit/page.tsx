import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  addArticleSourceAction,
  archiveArticleAction,
  deleteArticleSourceAction,
  publishArticleAction,
  updateArticleAction,
  updateSourceVerificationAction,
} from "../../actions";

type EditArticlePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
};

const messages: Record<string, string> = {
  category: "Kategori tidak tersedia. Pilih kategori aktif.",
  save: "Perubahan gagal disimpan. Periksa koneksi dan hak akses database.",
  source: "Isi nama sumber dan URL HTTP/HTTPS yang valid.",
  "source-save": "Perubahan sumber gagal disimpan.",
  locked: "Artikel ini tidak lagi berstatus draft sehingga bagian tertentu terkunci.",
  "source-required": "Tambahkan sumber dan tandai minimal satu sumber sebagai Terverifikasi sebelum menerbitkan.",
  "content-required": "Judul, ringkasan minimal 20 karakter, dan isi minimal 120 karakter wajib lengkap.",
  publish: "Artikel gagal diterbitkan. Periksa kembali database.",
  archive: "Artikel gagal diarsipkan.",
};
const savedMessages: Record<string, string> = {
  created: "Draft berhasil dibuat.", updated: "Perubahan artikel berhasil disimpan.",
  source: "Sumber berhasil ditambahkan sebagai Belum diverifikasi.",
  verification: "Status verifikasi sumber berhasil diperbarui.",
  "source-removed": "Sumber berhasil dihapus.", published: "Artikel berhasil diterbitkan.",
};
const kindLabels: Record<string, string> = {
  original: "Berita / original", curated: "Kurasi", analysis: "Analisis", investigation: "Investigasi",
};
const sourceKindLabels: Record<string, string> = {
  official_document: "Dokumen resmi", government_data: "Data pemerintah",
  interview: "Wawancara", media_report: "Laporan media", research: "Riset", other: "Lainnya",
};
const verificationLabels: Record<string, string> = {
  unverified: "Belum diverifikasi", reviewed: "Sudah ditinjau",
  verified: "Terverifikasi", disputed: "Diperdebatkan",
};

export default async function EditArticlePage({ params, searchParams }: EditArticlePageProps) {
  const { id } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const [{ data: article, error }, { data: categories }, { data: sources }] = await Promise.all([
    supabase.from("articles").select("id,title,slug,excerpt,content_md,status,kind,category_id,published_at,updated_at")
      .eq("id", id).maybeSingle(),
    supabase.from("categories").select("id,name").eq("is_active", true).order("sort_order"),
    supabase.from("article_sources").select("id,source_name,source_url,source_kind,verification,note,created_at")
      .eq("article_id", id).order("sort_order"),
  ]);
  if (error || !article) notFound();

  const isDraft = article.status === "draft";
  const verifiedCount = sources?.filter((source) => source.verification === "verified").length ?? 0;

  return (
    <div className="admin-content admin-editor-content">
      <header className="admin-page-header">
        <div>
          <p className="admin-eyebrow">EDITORIAL / {article.status.toUpperCase()}</p>
          <h1>Edit artikel</h1>
          <p>Slug: /{article.slug} · Terakhir diperbarui {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(article.updated_at))}</p>
        </div>
        <Link className="admin-back-link" href="/admin/articles">← Daftar artikel</Link>
      </header>

      {query.error && messages[query.error] ? <p className="admin-error" role="alert">{messages[query.error]}</p> : null}
      {query.saved && savedMessages[query.saved] ? <p className="admin-notice" role="status">{savedMessages[query.saved]}</p> : null}

      <form action={updateArticleAction} className="admin-editor-form" noValidate>
        <input type="hidden" name="article_id" value={article.id} />
        <div className="admin-editor-main">
          <label htmlFor="title">Judul artikel</label>
          <input id="title" name="title" required minLength={5} maxLength={180} defaultValue={article.title} disabled={!isDraft} />
          <label htmlFor="excerpt">Ringkasan</label>
          <textarea id="excerpt" name="excerpt" rows={3} maxLength={320} defaultValue={article.excerpt ?? ""} disabled={!isDraft} />
          <label htmlFor="content_md">Isi naskah (Markdown)</label>
          <textarea id="content_md" name="content_md" rows={20} maxLength={100000} defaultValue={article.content_md} disabled={!isDraft} />
          <small className="admin-field-help">Riwayat perubahan naskah disimpan otomatis ketika artikel diperbarui.</small>
        </div>
        <aside className="admin-editor-side">
          <div className="admin-editor-card">
            <h2>Pengaturan naskah</h2>
            <label htmlFor="kind">Jenis artikel</label>
            <select id="kind" name="kind" defaultValue={article.kind} disabled={!isDraft}>
              {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label htmlFor="category_id">Kategori</label>
            <select id="category_id" name="category_id" defaultValue={article.category_id ?? ""} disabled={!isDraft}>
              <option value="">Tanpa kategori</option>
              {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <div className="admin-draft-note">
              <strong>Status: {article.status === "published" ? "Terbit" : article.status === "archived" ? "Arsip" : "Draft"}</strong>
              <p>{isDraft ? "Draft hanya terlihat oleh pemilik redaksi." : "Artikel sudah melewati tahap draft."}</p>
            </div>
            {isDraft ? <button type="submit" className="admin-save-button">Simpan perubahan</button> : null}
            {article.status === "published" ? <p className="admin-field-help">Diterbitkan: {article.published_at ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date(article.published_at)) : "Tanggal tidak tersedia"}</p> : null}
          </div>
        </aside>
      </form>

      <section className="admin-source-section">
        <div className="admin-source-heading">
          <div><p className="admin-eyebrow">AKUNTABILITAS</p><h2>Sumber dan verifikasi</h2></div>
          <span>{verifiedCount} sumber terverifikasi dari {sources?.length ?? 0}</span>
        </div>
        <p className="admin-source-intro">Simpan URL rujukan. Status verifikasi adalah catatan editorial internal, bukan jaminan independen atas kebenaran isi sumber.</p>
        {sources && sources.length > 0 ? (
          <div className="admin-source-list">
            {sources.map((source) => (
              <article className="admin-source-item" key={source.id}>
                <div className="admin-source-info">
                  <strong>{source.source_name}</strong>
                  <a href={source.source_url} target="_blank" rel="noreferrer noopener">{source.source_url}</a>
                  <small>{sourceKindLabels[source.source_kind] ?? source.source_kind}{source.note ? ` · ${source.note}` : ""}</small>
                </div>
                <div className="admin-source-controls">
                  {isDraft ? (
                    <>
                      <form action={updateSourceVerificationAction}>
                        <input type="hidden" name="article_id" value={id} /><input type="hidden" name="source_id" value={source.id} />
                        <label className="sr-only" htmlFor={`verification-${source.id}`}>Status verifikasi untuk {source.source_name}</label>
                        <select id={`verification-${source.id}`} name="verification" defaultValue={source.verification}>
                          {Object.entries(verificationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                        <button type="submit" className="admin-small-button">Perbarui</button>
                      </form>
                      <form action={deleteArticleSourceAction}>
                        <input type="hidden" name="article_id" value={id} /><input type="hidden" name="source_id" value={source.id} />
                        <button type="submit" className="admin-small-button danger">Hapus</button>
                      </form>
                    </>
                  ) : <span className={`admin-status ${source.verification === "verified" ? "status-published" : ""}`}>{verificationLabels[source.verification]}</span>}
                </div>
              </article>
            ))}
          </div>
        ) : <div className="admin-empty admin-source-empty"><strong>Belum ada sumber.</strong><p>Tambahkan dokumen, data, wawancara, atau laporan media yang mendukung artikel.</p></div>}

        {isDraft ? (
          <form action={addArticleSourceAction} className="admin-add-source-form" noValidate>
            <input type="hidden" name="article_id" value={id} />
            <h3>Tambah sumber</h3>
            <label htmlFor="source_name">Nama sumber</label>
            <input id="source_name" name="source_name" required minLength={2} maxLength={180} placeholder="Contoh: BPS, dokumen kementerian, laporan media" />
            <label htmlFor="source_url">URL sumber</label>
            <input id="source_url" name="source_url" type="url" required placeholder="https://..." />
            <label htmlFor="source_kind">Jenis sumber</label>
            <select id="source_kind" name="source_kind" defaultValue="other">
              <option value="official_document">Dokumen resmi</option><option value="government_data">Data pemerintah</option>
              <option value="interview">Wawancara</option><option value="media_report">Laporan media</option>
              <option value="research">Riset</option><option value="other">Lainnya</option>
            </select>
            <label htmlFor="note">Catatan (opsional)</label>
            <textarea id="note" name="note" rows={2} maxLength={1000} placeholder="Bagian data atau klaim yang didukung sumber ini" />
            <button type="submit" className="admin-save-button">Simpan sumber</button>
          </form>
        ) : null}
      </section>

      {isDraft ? (
        <section className="admin-publish-panel">
          <div><p className="admin-eyebrow">PUBLIKASI</p><h2>Terbitkan artikel</h2><p>Butuh ringkasan minimal 20 karakter, isi minimal 120 karakter, dan setidaknya satu sumber berstatus Terverifikasi.</p></div>
          <form action={publishArticleAction}><input type="hidden" name="article_id" value={id} /><button type="submit" className="admin-publish-button">Terbitkan sekarang</button></form>
        </section>
      ) : article.status === "published" ? (
        <section className="admin-publish-panel">
          <div><p className="admin-eyebrow">STATUS PUBLIKASI</p><h2>Artikel sedang terbit</h2><p>Untuk menghentikan penayangan, pindahkan artikel ke arsip.</p></div>
          <form action={archiveArticleAction}><input type="hidden" name="article_id" value={id} /><button type="submit" className="admin-archive-button">Arsipkan artikel</button></form>
        </section>
      ) : null}
    </div>
  );
}
