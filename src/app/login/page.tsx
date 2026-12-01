import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Masuk Redaksi",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
  invalid: "Masukkan email dan kata sandi yang valid.",
  credentials: "Email atau kata sandi tidak cocok.",
  unauthorized: "Akun ini tidak memiliki akses pemilik redaksi.",
  configuration: "Konfigurasi Supabase belum lengkap di server.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const hasSupabaseConfig =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

  if (hasSupabaseConfig) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.app_metadata?.role === "owner") {
      redirect("/admin");
    }
  }

  const errorMessage = !hasSupabaseConfig
    ? errorMessages.configuration
    : params.error
      ? errorMessages[params.error]
      : undefined;

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Link className="auth-brand" href="/">TrustMe<span>.</span></Link>
        <p className="auth-eyebrow">RUANG REDAKSI</p>
        <h1>Masuk ke redaksi</h1>
        <p className="auth-description">
          Akses khusus pemilik untuk mengelola naskah, sumber, dan publikasi TrustMe.
        </p>

        {errorMessage ? <p className="auth-error" role="alert">{errorMessage}</p> : null}

        <LoginForm disabled={!hasSupabaseConfig} />

        <Link className="auth-back" href="/">← Kembali ke TrustMe</Link>
      </section>
    </main>
  );
}
