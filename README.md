# TRUSTME

**Independent News. Evidence First.**

Portal berita independen Indonesia untuk berita orisinal, kurasi terverifikasi, investigasi, dan analisis berbasis data.

## Stack

- Next.js App Router + TypeScript
- Supabase PostgreSQL, Auth, dan Storage
- Node.js 22 LTS
- Docker multi-stage image + Docker Compose
- GitHub Actions + GitHub Container Registry (GHCR)
- Ubuntu VPS + Nginx reverse proxy

## Model redaksi

- Satu pemilik redaksi dengan akses admin.
- Naskah baru disimpan sebagai draft.
- Draft tidak ditampilkan di situs publik.
- Artikel hanya dapat diterbitkan setelah memiliki ringkasan, isi, dan minimal satu sumber berstatus terverifikasi.
- Persyaratan publikasi diperiksa di Server Action dan ditegakkan ulang oleh trigger PostgreSQL.
- Setiap perubahan artikel membuat snapshot riwayat revisi melalui trigger database.
- Sumber dan status verifikasi dikelola dari ruang redaksi.

## Local development

1. Install Node.js 22 LTS.
2. Salin `.env.example` menjadi `.env.local`.
3. Isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `SITE_URL`.
4. Jalankan `npm ci`.
5. Jalankan `npm run dev`.

Pemeriksaan proyek:

```bash
npm run lint
npm run typecheck
npm run build
```

## Supabase setup

1. Buat proyek Supabase khusus TrustMe pada organisasi dan region yang disepakati.
2. Tinjau lalu jalankan migration `supabase/migrations/001_initial_schema.sql` pada proyek development, bukan langsung pada database produksi.
3. Buat akun pemilik redaksi melalui Supabase Auth dan konfirmasi emailnya.
4. Isi `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, dan `OWNER_EMAIL` di `.env.local`.
5. Jalankan `npm run auth:make-owner`. Skrip server-side menetapkan `app_metadata.role = owner` melalui Supabase Admin API.
6. Hapus `SUPABASE_SERVICE_ROLE_KEY` dan `OWNER_EMAIL` dari environment aplikasi setelah role berhasil ditetapkan. Jangan pernah menaruh service-role key di variabel `NEXT_PUBLIC_*`, kode browser, atau repository.
7. Keluar lalu masuk kembali agar sesi memperoleh klaim terbaru.

Jangan pernah memberi browser atau pengguna biasa kemampuan mengubah `app_metadata`.

## VPS deployment (temporary IP preview)

Image produksi dibangun di GitHub Actions, bukan di VPS. Ini mengurangi beban RAM saat build pada server kecil.

### GitHub Container Registry

1. Push ke `main` akan menjalankan lint, typecheck, production build, lalu menerbitkan image `ghcr.io/loop575/trustme:latest`.
2. Setelah image pertama terbit, buka [GitHub Packages](https://github.com/LoOp575/Trustme/pkgs/container/trustme).
3. Buka Package settings lalu ubah visibility menjadi **Public** agar VPS dapat melakukan pull tanpa token registry. Jangan ubah visibility repository jika tidak diperlukan.

### Persiapan VPS Ubuntu

Target VPS yang sudah pernah disiapkan adalah DigitalOcean Ubuntu dengan Docker. Catatan sebelumnya menunjukkan RAM sekitar 954 MiB (kelas 1 GB), sehingga image dibangun di GitHub Actions dan bukan di VPS. Versi Ubuntu, RAM aktual, port aktif, serta kondisi Nginx tetap harus diperiksa ulang sebelum mengubah server.

Clone repository terlebih dahulu, lalu jalankan pemeriksaan read-only:

```bash
sudo mkdir -p /opt/trustme
sudo chown "$USER":"$USER" /opt/trustme
git clone https://github.com/LoOp575/Trustme.git /opt/trustme
cd /opt/trustme
bash scripts/vps-preflight.sh
```

Skrip hanya membaca kondisi OS, RAM, disk, Docker, Nginx, port, firewall, dan alamat IPv4 publik. Tidak ada konfigurasi yang diubah. Periksa hasilnya sebelum melanjutkan.

Pasang Nginx jika belum tersedia:

```bash
sudo apt update
sudo apt install -y nginx
cp .env.production.example .env.production
nano .env.production
```

Isi `.env.production`:
- `SUPABASE_URL`: kosongkan sampai proyek TrustMe tersedia.
- `SUPABASE_PUBLISHABLE_KEY`: kosongkan sampai proyek TrustMe tersedia.
- `SITE_URL`: gunakan `http://IP_PUBLIK_VPS` untuk preview sementara.

File ini hanya berada di VPS dan tidak boleh dikomit.

### Jalankan aplikasi

Setelah package GHCR sudah Public dan image `latest` berhasil diterbitkan:

```bash
cd /opt/trustme
bash scripts/deploy.sh
```

Aplikasi hanya bind ke `127.0.0.1:3000`, bukan ke seluruh interface publik. Health check tersedia di `/api/health`.

### Nginx untuk preview IP

```bash
sudo cp /opt/trustme/deploy/nginx/trustme.conf /etc/nginx/sites-available/trustme
sudo ln -s /etc/nginx/sites-available/trustme /etc/nginx/sites-enabled/trustme
sudo nginx -t
sudo systemctl reload nginx
```

Jika konfigurasi default Nginx masih aktif dan bentrok sebagai `default_server`, periksa dulu sebelum menonaktifkannya. Jangan menghapus konfigurasi situs lain yang sedang dipakai.

Buka port SSH (22) dan HTTP (80) di firewall/provider. Buka HTTPS (443) sebelum menjalankan skrip sertifikat IP. Jangan membuka port 3000 ke internet.

**Penting:** konfigurasi IP-only sengaja memblokir `/login` dan `/admin` sampai HTTPS aktif. Jangan masukkan kredensial admin melalui HTTP.

### HTTPS sementara tanpa domain

Let's Encrypt sekarang menerbitkan sertifikat untuk alamat IPv4 publik. Sertifikat IP memakai profil *short-lived* dengan masa berlaku sekitar 6 hari, sehingga pembaruan otomatis wajib aktif. Certbot 5.4.0 atau lebih baru mendukungnya, tetapi Nginx harus dimuat ulang melalui deploy hook setelah sertifikat diperbarui. Lihat [pengumuman Let's Encrypt](https://letsencrypt.org/2026/01/15/6day-and-ip-address-certificates-are-generally-available) dan [panduan Certbot](https://letsencrypt.org/2026/03/11/shorter-certs-certbot).

Setelah Supabase sudah dikonfigurasi di `.env.production`, port 80 dapat diakses dari internet, dan konfigurasi Nginx HTTP di atas aktif:

```bash
sudo snap install --classic certbot
if [ ! -e /usr/local/bin/certbot ]; then sudo ln -s /snap/bin/certbot /usr/local/bin/certbot; fi
sudo bash scripts/enable-ip-tls.sh IP_PUBLIK_VPS EMAIL_AKTIF
```

Skrip menguji validasi staging terlebih dahulu, meminta sertifikat IP, memasang deploy hook untuk reload Nginx, mengaktifkan timer Certbot, menguji pembaruan, mengubah `SITE_URL` menjadi HTTPS, lalu memeriksa endpoint health. IP publik harus stabil. Pantau timer dengan:

```bash
systemctl list-timers --all | grep -i certbot
```

Dengan sertifikat IP aktif, login dan admin dapat dibuka melalui HTTPS tanpa membeli domain dulu. Saat domain dipilih, kita ganti konfigurasi ini dengan sertifikat domain biasa dan URL kanonis baru.

## Security

- Halaman `/admin` diperiksa melalui middleware dan layout server.
- Server actions memeriksa kembali sesi dan role pemilik sebelum mutasi.
- Supabase RLS menjadi lapisan otorisasi database.
- Role pemilik berada di `app_metadata`, bukan `user_metadata` yang dapat diedit pengguna.
- Trigger database menolak publikasi tanpa isi dan sumber terverifikasi serta mencegah penghapusan sumber terverifikasi terakhir dari artikel terbit.
- URL sumber hanya menerima protokol HTTP/HTTPS.
- Perubahan artikel disimpan dalam tabel `article_revisions`.
- Jangan commit `.env.local`, `.env.production`, password database, Supabase secret/service-role key, atau kredensial VPS.
- Gunakan HTTPS sebelum mengaktifkan login/admin untuk publik.

## Current implementation

- [x] Next.js foundation dan homepage editorial
- [x] Supabase server client
- [x] Skema database awal dan kebijakan RLS
- [x] Login dan logout pemilik redaksi
- [x] Proteksi route admin
- [x] Dashboard ringkasan redaksi
- [x] Daftar artikel
- [x] Pembuatan draft dan edit naskah
- [x] Tambah/hapus sumber dan status verifikasi
- [x] Pemeriksaan syarat publikasi dan arsip
- [x] Halaman detail artikel publik
- [x] Halaman kategori dinamis
- [x] Homepage mengambil artikel terbit dari database
- [x] Sitemap dinamis dan metadata artikel
- [x] Database-level publication gate
- [x] Docker production image dan Compose
- [x] Nginx IP-only preview configuration
- [x] Health endpoint
- [x] CI lint, typecheck, build, dan GHCR publishing
- [ ] Dedicated Supabase project, migration execution, RLS integration tests
- [ ] Owner account bootstrap against live Supabase
- [ ] Public image upload
- [ ] Public corrections workflow
- [ ] HTTPS activation (temporary IP certificate or final domain)
- [ ] VPS deployment and live smoke test
- [ ] Backup and monitoring

## Current deployment blockers

- Supabase organization currently has two active Free projects. The platform returned a $0 project quote but rejected another project due to the active-project limit. No existing project was paused or modified.
- VPS is known to be a SurferCloud Ubuntu server with Docker available; its public IP, exact OS release, SSH access details, and Nginx status still need verification.
- Domain intentionally remains undecided. A temporary Let's Encrypt IP certificate is prepared as an HTTPS path, but it has not been requested or installed.

No production database migration or deployment has been claimed as complete until it has been executed and verified.
