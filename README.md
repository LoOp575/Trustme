# TRUSTME

**Independent News. Evidence First.**

Portal berita independen Indonesia untuk berita orisinal, kurasi terverifikasi, investigasi, dan analisis berbasis data.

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
- Artikel hanya dapat diterbitkan setelah memiliki ringkasan, isi, dan minimal satu sumber berstatus terverifikasi.
- Setiap perubahan artikel membuat snapshot riwayat revisi melalui trigger database.
- Sumber dan status verifikasi dikelola dari ruang redaksi.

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
4. Salin `.env.example` menjadi `.env.local`, lalu isi `SUPABASE_SERVICE_ROLE_KEY` dan `OWNER_EMAIL` dengan service-role key proyek development dan email akun pemilik yang sudah dibuat serta dikonfirmasi.
5. Jalankan `npm run auth:make-owner`. Skrip server-side mencari akun berdasarkan email dan menetapkan `app_metadata.role = owner` melalui Supabase Admin API. Skrip tidak menampilkan atau menyimpan service-role key.
6. Hapus `SUPABASE_SERVICE_ROLE_KEY` dan `OWNER_EMAIL` dari environment setelah role berhasil ditetapkan, atau simpan hanya di secret manager yang tepercaya. Jangan pernah menaruh service-role key di variabel `NEXT_PUBLIC_*`, kode browser, atau repository.
7. Keluar lalu masuk kembali agar sesi memperoleh klaim terbaru.

Jangan pernah memberi browser atau pengguna biasa kemampuan mengubah `app_metadata`. Jangan menaruh service-role key di variabel `NEXT_PUBLIC_*` atau kode browser.

## Security

- Halaman `/admin` diperiksa melalui middleware dan layout server.
- Server actions memeriksa kembali sesi dan role pemilik sebelum mutasi.
- Supabase RLS menjadi lapisan otorisasi database.
- URL sumber hanya menerima protokol HTTP/HTTPS.
- Perubahan artikel disimpan dalam tabel `article_revisions`.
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
- [x] Pembuatan draft
- [x] Edit naskah dan kategori
- [x] Tambah/hapus sumber
- [x] Status verifikasi sumber
- [x] Pemeriksaan syarat publikasi dan arsip
- [x] Halaman detail artikel publik
- [x] Halaman kategori dinamis
- [x] Homepage mengambil artikel terbit dari database
- [ ] Editor Markdown dengan preview
- [ ] Unggah media
- [ ] Pengelolaan koreksi dan revisi yang terlihat publik
- [x] Sitemap dinamis dan metadata artikel
- [ ] Backup, monitoring, dan deployment VPS

Status verifikasi terakhir: lihat tab Actions untuk hasil CI pada commit terbaru. Skrip bootstrap role pemilik sudah tersedia, tetapi belum dijalankan terhadap proyek Supabase. Migration belum dijalankan ke proyek Supabase dan belum ada deployment produksi. `package-lock.json` sudah dikomit dan workflow CI berikutnya menggunakan `npm ci` untuk menguji instalasi yang terkunci.
