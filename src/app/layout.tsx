import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  // Force request-time metadata so SITE_URL can be injected when the container starts.
  await headers();
  const siteUrl = process.env.SITE_URL || "http://localhost:3000";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: "TrustMe | Berita, Data, dan Analisis",
      template: "%s | TrustMe",
    },
    description:
      "TrustMe adalah media digital independen yang menyajikan berita, riset, dan analisis berbasis sumber yang dapat diperiksa.",
    applicationName: "TrustMe",
    openGraph: {
      type: "website",
      siteName: "TrustMe",
      title: "TrustMe | Berita, Data, dan Analisis",
      description: "Berita independen, riset, dan analisis berbasis bukti.",
      locale: "id_ID",
    },
    robots: { index: true, follow: true },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
