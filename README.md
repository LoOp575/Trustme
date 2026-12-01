# TRUSTME

Independent News. Evidence First.

Portal berita independen Indonesia dengan berita orisinal, kurasi terverifikasi, investigasi, dan analisis berbasis data.

## Stack
- Next.js App Router + TypeScript
- Supabase PostgreSQL, Auth, Storage
- Ubuntu VPS + Nginx + systemd
- Cloudflare DNS/CDN/TLS
- GitHub

## Editorial model
Single owner/admin. Artikel publik hanya dapat dibaca setelah berstatus published. Draft dan operasi editorial dilindungi Supabase RLS.

## Local development
1. Install Node.js 22 LTS.
2. Copy .env.example to .env.local and fill Supabase project URL and publishable key.
3. Run npm install.
4. Run npm run dev.

## First deployment
Build with npm run build and run with npm run start behind Nginx. Do not expose port 3000 publicly.

## Security
Never commit .env.local, database passwords, Supabase secret/service-role keys, or VPS credentials. Public reads are restricted to published articles. Owner authorization uses app_metadata.role, not user_metadata.

## Current scope
Initial project foundation. CMS editor, owner login UI, article routes, SEO sitemap, NewsArticle schema, backups, and production deployment are subsequent milestones.
