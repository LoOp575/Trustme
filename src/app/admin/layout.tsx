import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/login/actions";
import "./admin.css";

export const metadata: Metadata = {
  title: "Dashboard Redaksi",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.app_metadata?.role !== "owner") {
    redirect("/login?error=unauthorized");
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-brand">TrustMe<span>.</span></Link>
        <p className="admin-side-label">WORKSPACE</p>
        <nav className="admin-nav" aria-label="Navigasi redaksi">
          <Link href="/admin">Ringkasan</Link>
          <Link href="/admin/articles">Artikel</Link>
          <Link href="/admin/articles/new">Tulis artikel</Link>
          <Link href="/">Lihat situs ↗</Link>
        </nav>
        <div className="admin-account">
          <span className="admin-avatar">R</span>
          <div>
            <strong>Redaksi TrustMe</strong>
            <small>{user.email}</small>
          </div>
        </div>
        <form action={signOutAction}>
          <button className="admin-logout" type="submit">Keluar</button>
        </form>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
