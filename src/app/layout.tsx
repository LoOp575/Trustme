import type { Metadata } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
