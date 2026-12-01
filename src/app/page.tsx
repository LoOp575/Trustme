const sections = [
  "Nasional",
  "Politik",
  "Ekonomi",
  "Bisnis",
  "Daerah",
  "Teknologi",
  "Investigasi",
  "Analisis",
];

export default function HomePage() {
  return (
    <main className="site-shell">
      <div className="topline">
        <span>MEDIA INDEPENDEN INDONESIA</span>
        <span>EDISI DIGITAL</span>
      </div>

      <header className="masthead">
        <a className="brand" href="/" aria-label="TrustMe beranda">
          TRUST<span>ME</span>
        </a>
        <p className="tagline">Independent News. Evidence First.</p>
      </header>

      <nav className="main-nav" aria-label="Navigasi utama">
        <a href="/">Beranda</a>
        {sections.map((section) => (
          <a href={`/kategori/${section.toLowerCase()}`} key={section}>
            {section}
          </a>
        ))}
      </nav>

      <section className="intro">
        <p className="eyebrow">RUANG REDAKSI</p>
        <h1>Berita yang bisa diperiksa. Analisis yang punya dasar.</h1>
        <p className="intro-copy">
          TrustMe menyiapkan ruang redaksi digital untuk berita independen,
          riset kebijakan, dan analisis berbasis sumber terbuka.
        </p>
      </section>

      <section className="empty-editorial" aria-labelledby="latest-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PUBLIKASI</p>
            <h2 id="latest-heading">Berita terbaru</h2>
          </div>
          <span className="section-rule" />
        </div>
        <div className="empty-state">
          <span className="empty-mark" aria-hidden="true">T</span>
          <h3>Belum ada artikel yang diterbitkan</h3>
          <p>
            Artikel akan tampil di sini setelah melewati pemeriksaan redaksi
            dan dilengkapi sumber yang dapat ditelusuri.
          </p>
        </div>
      </section>

      <footer className="site-footer">
        <strong>TRUSTME</strong>
        <span>Independent News. Evidence First.</span>
        <span>© {new Date().getFullYear()} TrustMe. Semua hak dilindungi.</span>
      </footer>
    </main>
  );
}
