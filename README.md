# TRUSTME

**Independent News. Evidence First.**

TrustMe adalah portal berita independen Indonesia untuk berita orisinal, kurasi terverifikasi, investigasi, dan analisis berbasis data.

## Stack

- Next.js App Router + TypeScript
- Supabase PostgreSQL, Auth, dan Storage
- Node.js 22 LTS
- Ubuntu VPS + Nginx + systemd
- Cloudflare DNS/CDN/TLS
- GitHub

## Model redaksi

- Satu pemilik redaksi dengan akses admin.
- Naskah baru disimpan sebagai draft.
- Draft tidak ditampilkan di situs publik.
- Artikel publik hanya dapat dibaca ketika statusnya `published` dan waktu publikasinya sudah tercapai.
- Setiap artikel dirancang untuk menyimpan sumber rujukan dan riwayat revisi.

## Local development

1. Install Node.js 22 LTS.
2. Salin `.env.example` menjadi `.env.local`.
3. Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, dan `NEXT_PUBLIC_SITE_URL`.
4. Jalankan `npm install`.
5. Jalankan `npm run dev`.

Pemeriksaan proyek:

```bash
npm run lint
npm run typecheck
npm run build
```

## Supabase setup

1. Buat proyek Supabase untuk lingkungan development terlebih dahulu.
2. Tinjau lalu jalankan migration `supabase/migrations/001_initial_schema.sql` pada proyek development, bukan langsung pada database produksi.
3. Buat akun pemilik redaksi melalui Supabase Auth.
4. Dari lingkungan administrasi tepercaya Supabase, atur `app_metadata` akun tersebut menjadi:

```json
{ "role": "owner" }
```

5. Keluar lalu masuk kembali agar sesi memperoleh klaim terbaru.

Jangan pernah memberikan kemampuan kepada browser atau pengguna biasa untuk mengubah `app_metadata`. Jangan menaruh service-role key di variabel `NEXT_PUBLIC_*` atau kode browser.

## Security

- Halaman `/admin` diperiksa melalui middleware dan layout server.
- Server actions memeriksa kembali sesi dan role pemilik sebelum menulis data.
- Supabase RLS tetap menjadi lapisan otorisasi database.
- Jangan commit `.env.local`, password database, Supabase secret/service-role key, atau kredensial VPS.
- Gunakan HTTPS dan jangan membuka port aplikasi Node.js secara langsung ke publik.

## Current implementation

- [x] Next.js foundation dan homepage editorial
- [x] Supabase server client
- [x] Skema database awal dan kebijakan RLS
- [x] Login dan logout pemilik redaksi
- [x] Proteksi route admin
- [x] Dashboard ringkasan redaksi
- [x] Daftar artikel
- [x] Pembuatan artikel sebagai draft
- [ ] Edit artikel dan editor yang lebih nyaman
- [ ] Pengelolaan sumber dan status verifikasi dari CMS
- [ ] Unggah media
- [ ] Alur review dan publikasi
- [ ] Halaman detail artikel publik dan sitemap dinamis
- [ ] Backup, monitoring, dan deployment VPS

Belum ada migration yang dijalankan ke proyek Supabase dan belum ada deployment produksi. Build/lint/typecheck juga belum diverifikasi pada runner; lakukan pemeriksaan sebelum deploy.
