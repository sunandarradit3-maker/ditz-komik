"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Provider = "archive" | "mangadex";

type Comic = {
  id: string;
  title: string;
  creator: string;
  description: string;
  year: string;
  downloads?: number;
  status?: string;
  tags: string[];
  cover: string;
  sourceUrl: string;
  license: string;
  provider: Provider;
};

type Chapter = {
  id: string;
  number: string;
  title: string;
  volume?: string | null;
  language: string;
  group: string;
};

type ReaderState = {
  title: string;
  subtitle: string;
  pages: string[];
  sourceUrl: string;
  attribution: string;
  notice?: string;
};

const navItems = ["Beranda", "Jelajah", "Genre", "Koleksi"];
const mangaDexEnabled = process.env.NEXT_PUBLIC_ENABLE_MANGADEX !== "false";

function shortNumber(value = 0) {
  return new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m21 21-4.35-4.35m2.35-5.65a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
    </svg>
  );
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? "filled" : ""}>
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V5H6.5A2.5 2.5 0 0 0 4 7.5v12Zm0 0A2.5 2.5 0 0 0 6.5 22H20" />
    </svg>
  );
}

export default function Home() {
  const [provider, setProvider] = useState<Provider>("archive");
  const [items, setItems] = useState<Comic[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Comic | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reader, setReader] = useState<ReaderState | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState("");
  const [readerMode, setReaderMode] = useState<"page" | "scroll">("page");
  const [pageIndex, setPageIndex] = useState(0);
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    const saved = window.localStorage.getItem("ditz-komik-favorites");
    if (!saved) return [];
    try {
      return JSON.parse(saved) as string[];
    } catch {
      window.localStorage.removeItem("ditz-komik-favorites");
      return [];
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);

  async function loadCatalog(nextProvider: Provider, nextQuery = "") {
    setLoading(true);
    setError("");
    setSelected(null);
    const endpoint =
      nextProvider === "archive"
        ? `/api/catalog?q=${encodeURIComponent(nextQuery)}`
        : `/api/mangadex?mode=search&q=${encodeURIComponent(nextQuery)}`;

    try {
      const response = await fetch(endpoint);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Provider gagal dimuat.");
      setItems(payload.items ?? []);
      if (!(payload.items ?? []).length) {
        setError("Belum ada judul yang cocok. Coba kata kunci lain.");
      }
    } catch (reason) {
      setItems([]);
      setError(
        reason instanceof Error
          ? reason.message
          : "Katalog sedang tidak dapat dijangkau.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/catalog?q=")
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Provider gagal dimuat.");
        }
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setItems(payload.items ?? []);
      })
      .catch((reason) => {
        if (!cancelled) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Katalog sedang tidak dapat dijangkau.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      "ditz-komik-favorites",
      JSON.stringify(favorites),
    );
  }, [favorites]);

  useEffect(() => {
    if (!selected || selected.provider !== "mangadex") return;

    async function loadChapters() {
      setDetailLoading(true);
      setChapters([]);
      setReaderError("");
      try {
        const response = await fetch(
          `/api/mangadex?mode=chapters&mangaId=${encodeURIComponent(selected!.id)}`,
        );
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Chapter gagal dimuat.");
        setChapters(payload.chapters ?? []);
      } catch (reason) {
        setReaderError(
          reason instanceof Error ? reason.message : "Chapter gagal dimuat.",
        );
      } finally {
        setDetailLoading(false);
      }
    }

    loadChapters();
  }, [selected]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  function changeProvider(nextProvider: Provider) {
    setProvider(nextProvider);
    setQuery("");
    setActiveQuery("");
    loadCatalog(nextProvider, "");
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = query.trim();
    setActiveQuery(normalized);
    loadCatalog(provider, normalized);
  }

  function toggleFavorite(comic: Comic) {
    const key = `${comic.provider}:${comic.id}`;
    setFavorites((current) =>
      current.includes(key)
        ? current.filter((value) => value !== key)
        : [...current, key],
    );
  }

  function openDetails(comic: Comic) {
    setSelected(comic);
    setChapters([]);
    setReaderError("");
  }

  async function openArchiveReader(comic: Comic) {
    setReaderLoading(true);
    setReaderError("");
    try {
      const response = await fetch(`/api/reader?id=${encodeURIComponent(comic.id)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Reader gagal dimuat.");
      setReader({
        title: comic.title,
        subtitle: comic.creator,
        pages: payload.pages,
        sourceUrl: payload.sourceUrl,
        attribution: payload.attribution,
        notice: `Konten bertanda ${payload.license}.`,
      });
      setPageIndex(0);
      setSelected(null);
    } catch (reason) {
      setReaderError(
        reason instanceof Error ? reason.message : "Reader gagal dimuat.",
      );
    } finally {
      setReaderLoading(false);
    }
  }

  async function openMangaChapter(comic: Comic, chapter: Chapter) {
    setReaderLoading(true);
    setReaderError("");
    try {
      const response = await fetch(
        `/api/mangadex?mode=read&chapterId=${encodeURIComponent(chapter.id)}`,
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Reader gagal dimuat.");
      setReader({
        title: comic.title,
        subtitle: `Chapter ${chapter.number}${chapter.title ? ` · ${chapter.title}` : ""}`,
        pages: payload.pages,
        sourceUrl: payload.sourceUrl,
        attribution: payload.attribution,
        notice: payload.notice,
      });
      setPageIndex(0);
      setSelected(null);
    } catch (reason) {
      setReaderError(
        reason instanceof Error ? reason.message : "Reader gagal dimuat.",
      );
    } finally {
      setReaderLoading(false);
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="DiTz Komik beranda">
          <span className="brand-mark">D</span>
          <span>
            <strong>DiTz</strong> KOMIK
          </span>
        </a>

        <nav className={menuOpen ? "main-nav open" : "main-nav"}>
          {navItems.map((item, index) => (
            <a
              href={index === 0 ? "#top" : "#catalog"}
              key={item}
              className={index === 0 ? "active" : ""}
              onClick={() => setMenuOpen(false)}
            >
              {item}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button
            className="round-button favorites-count"
            aria-label={`${favorites.length} komik favorit`}
            onClick={() => document.getElementById("catalog")?.scrollIntoView()}
          >
            <HeartIcon filled={favorites.length > 0} />
            {favorites.length > 0 && <span>{favorites.length}</span>}
          </button>
          <button
            className="menu-button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Buka navigasi"
            aria-expanded={menuOpen}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-art" />
        <div className="hero-grid" />
        <div className="hero-content">
          <div className="eyebrow">
            <span /> ORIGINAL DEMO SERIES
          </div>
          <h1>
            NEON
            <br />
            <em>REQUIEM</em>
          </h1>
          <p>
            Di kota yang menjual ingatan sebagai mata uang, seorang kurir muda
            menemukan satu fragmen yang mampu meruntuhkan seluruh sistem.
          </p>
          <div className="hero-tags">
            <span>Action</span>
            <span>Cyberpunk</span>
            <span>Mystery</span>
          </div>
          <div className="hero-actions">
            <button
              className="primary-button"
              onClick={() =>
                document.getElementById("catalog")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              <BookIcon /> Jelajahi Komik
            </button>
            <button
              className="text-button"
              onClick={() =>
                document.getElementById("about-api")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              Cara kerjanya <ArrowIcon />
            </button>
          </div>
        </div>

        <div className="hero-foot">
          <div>
            <strong>2</strong>
            <span>Provider terpasang</span>
          </div>
          <div>
            <strong>IIIF</strong>
            <span>Reader halaman asli</span>
          </div>
          <div>
            <strong>Rp0</strong>
            <span>Biaya API awal</span>
          </div>
        </div>
      </section>

      <section className="catalog-section" id="catalog">
        <div className="section-heading">
          <div>
            <span className="section-kicker">LIVE CATALOG</span>
            <h2>Temukan bacaan berikutnya</h2>
            <p>
              Katalog diambil langsung dari provider, lalu dirapikan melalui API
              internal DiTz Komik.
            </p>
          </div>
          <form className="search-box" onSubmit={submitSearch}>
            <SearchIcon />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={
                provider === "archive"
                  ? "Cari komik public domain..."
                  : "Cari judul manga..."
              }
              aria-label="Cari komik"
            />
            <button type="submit">Cari</button>
          </form>
        </div>

        <div className="provider-bar">
          <div className="provider-tabs" role="tablist" aria-label="Pilih provider">
            <button
              role="tab"
              aria-selected={provider === "archive"}
              className={provider === "archive" ? "active" : ""}
              onClick={() => changeProvider("archive")}
            >
              <span className="status-dot" /> Public Domain
            </button>
            {mangaDexEnabled && (
              <button
                role="tab"
                aria-selected={provider === "mangadex"}
                className={provider === "mangadex" ? "active" : ""}
                onClick={() => changeProvider("mangadex")}
              >
                MangaDex <small>NONKOMERSIAL</small>
              </button>
            )}
          </div>
          <p className="result-note">
            {activeQuery ? `Hasil untuk “${activeQuery}”` : "Pilihan populer"}
            <span>·</span> {items.length} judul
          </p>
        </div>

        {provider === "mangadex" && (
          <aside className="usage-banner">
            <strong>Mode demonstrasi.</strong> MangaDex mewajibkan kredit dan
            tidak mengizinkan iklan atau layanan berbayar pada aplikasi yang
            memakai API-nya. Gunakan provider Public Domain untuk produk
            komersial.
          </aside>
        )}

        {loading ? (
          <div className="comic-grid skeleton-grid" aria-label="Memuat katalog">
            {Array.from({ length: 8 }).map((_, index) => (
              <div className="skeleton-card" key={index}>
                <div />
                <span />
                <span />
              </div>
            ))}
          </div>
        ) : error && !items.length ? (
          <div className="empty-state">
            <span>404</span>
            <h3>Katalog belum nyambung</h3>
            <p>{error}</p>
            <button onClick={() => loadCatalog(provider, activeQuery)}>
              Coba lagi
            </button>
          </div>
        ) : (
          <div className="comic-grid">
            {items.map((comic, index) => {
              const favoriteKey = `${comic.provider}:${comic.id}`;
              return (
                <article className="comic-card" key={favoriteKey}>
                  <button
                    className="cover-button"
                    onClick={() => openDetails(comic)}
                    aria-label={`Buka detail ${comic.title}`}
                  >
                    <img src={comic.cover} alt={`Sampul ${comic.title}`} loading="lazy" />
                    <span className="card-rank">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="read-overlay">
                      Baca sekarang <ArrowIcon />
                    </span>
                  </button>
                  <div className="card-copy">
                    <div className="card-title-row">
                      <button onClick={() => openDetails(comic)}>
                        <h3>{comic.title}</h3>
                      </button>
                      <button
                        className="favorite-button"
                        onClick={() => toggleFavorite(comic)}
                        aria-label={
                          favoriteSet.has(favoriteKey)
                            ? "Hapus dari favorit"
                            : "Tambah ke favorit"
                        }
                      >
                        <HeartIcon filled={favoriteSet.has(favoriteKey)} />
                      </button>
                    </div>
                    <p>{comic.creator}</p>
                    <div className="card-meta">
                      <span>{comic.year}</span>
                      {comic.downloads ? (
                        <span>{shortNumber(comic.downloads)} pembaca</span>
                      ) : (
                        <span>{comic.tags[0] ?? "Comic"}</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="api-section" id="about-api">
        <div className="api-visual" aria-hidden="true">
          <span className="api-orbit orbit-one" />
          <span className="api-orbit orbit-two" />
          <div className="api-core">API</div>
          <span className="api-node node-one">IIIF</span>
          <span className="api-node node-two">MD</span>
          <span className="api-node node-three">CMS</span>
        </div>
        <div className="api-copy">
          <span className="section-kicker">PROVIDER ARCHITECTURE</span>
          <h2>Satu reader, banyak sumber.</h2>
          <p>
            Website tidak dikunci ke satu layanan. Provider dipisahkan dari
            tampilan, jadi katalog legal, unggahan milik sendiri, atau API baru
            dapat dipasang tanpa membangun ulang reader.
          </p>
          <ul>
            <li>
              <strong>Internet Archive + IIIF</strong>
              Aktif sebagai sumber komik bertanda public domain.
            </li>
            <li>
              <strong>MangaDex adapter</strong>
              Terpasang sebagai demonstrasi nonkomersial dengan kredit sumber.
            </li>
            <li>
              <strong>CMS-ready</strong>
              Jalur berikutnya untuk komik original dan konten milik pembeli.
            </li>
          </ul>
        </div>
      </section>

      <footer>
        <a className="brand footer-brand" href="#top">
          <span className="brand-mark">D</span>
          <span>
            <strong>DiTz</strong> KOMIK
          </span>
        </a>
        <p>Comic reader API prototype · Dibangun untuk konten legal dan original.</p>
        <div>
          <a href="https://archive.org" target="_blank" rel="noreferrer">
            Internet Archive
          </a>
          <a href="https://mangadex.org" target="_blank" rel="noreferrer">
            MangaDex
          </a>
        </div>
      </footer>

      {selected && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setSelected(null)}
        >
          <section
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail ${selected.title}`}
            onClick={(event) => event.stopPropagation()}
          >
            <button className="modal-close" onClick={() => setSelected(null)}>
              <CloseIcon />
              <span className="sr-only">Tutup</span>
            </button>
            <div className="detail-cover">
              <img src={selected.cover} alt={`Sampul ${selected.title}`} />
              <span>{selected.provider === "archive" ? "PUBLIC DOMAIN" : "MANGADEX"}</span>
            </div>
            <div className="detail-content">
              <span className="section-kicker">{selected.creator}</span>
              <h2>{selected.title}</h2>
              <div className="detail-tags">
                {selected.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <p>{selected.description}</p>

              {selected.provider === "archive" ? (
                <div className="detail-actions">
                  <button
                    className="primary-button"
                    onClick={() => openArchiveReader(selected)}
                    disabled={readerLoading}
                  >
                    <BookIcon />
                    {readerLoading ? "Menyiapkan halaman..." : "Mulai membaca"}
                  </button>
                  <a href={selected.sourceUrl} target="_blank" rel="noreferrer">
                    Lihat sumber <ArrowIcon />
                  </a>
                </div>
              ) : (
                <div className="chapter-panel">
                  <div className="chapter-heading">
                    <strong>Daftar chapter</strong>
                    <span>{chapters.length} tersedia</span>
                  </div>
                  {detailLoading ? (
                    <div className="chapter-loading">Mengambil chapter...</div>
                  ) : chapters.length ? (
                    <div className="chapter-list">
                      {chapters.map((chapter) => (
                        <button
                          key={chapter.id}
                          onClick={() => openMangaChapter(selected, chapter)}
                          disabled={readerLoading}
                        >
                          <span>
                            <strong>Chapter {chapter.number}</strong>
                            <small>{chapter.title}</small>
                          </span>
                          <em>{chapter.group}</em>
                          <ArrowIcon />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="chapter-loading">Belum ada chapter berbahasa Inggris.</div>
                  )}
                </div>
              )}

              {readerError && <p className="inline-error">{readerError}</p>}
              <div className="license-note">
                <span className="status-dot" /> {selected.license}
              </div>
            </div>
          </section>
        </div>
      )}

      {reader && (
        <section className="reader-shell" aria-label={`Membaca ${reader.title}`}>
          <header className="reader-header">
            <button className="reader-close" onClick={() => setReader(null)}>
              <CloseIcon />
              <span>Tutup</span>
            </button>
            <div className="reader-title">
              <strong>{reader.title}</strong>
              <span>{reader.subtitle}</span>
            </div>
            <div className="reader-modes">
              <button
                className={readerMode === "page" ? "active" : ""}
                onClick={() => setReaderMode("page")}
              >
                Halaman
              </button>
              <button
                className={readerMode === "scroll" ? "active" : ""}
                onClick={() => setReaderMode("scroll")}
              >
                Vertikal
              </button>
            </div>
          </header>

          {readerMode === "page" ? (
            <div className="page-reader">
              <button
                className="page-nav previous"
                onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
                disabled={pageIndex === 0}
                aria-label="Halaman sebelumnya"
              >
                ‹
              </button>
              <img
                src={reader.pages[pageIndex]}
                alt={`Halaman ${pageIndex + 1} ${reader.title}`}
              />
              <button
                className="page-nav next"
                onClick={() =>
                  setPageIndex((index) =>
                    Math.min(reader.pages.length - 1, index + 1),
                  )
                }
                disabled={pageIndex === reader.pages.length - 1}
                aria-label="Halaman berikutnya"
              >
                ›
              </button>
              <div className="page-progress">
                <span style={{ width: `${((pageIndex + 1) / reader.pages.length) * 100}%` }} />
                <strong>
                  {pageIndex + 1} / {reader.pages.length}
                </strong>
              </div>
            </div>
          ) : (
            <div className="scroll-reader">
              {reader.pages.map((page, index) => (
                <img
                  src={page}
                  alt={`Halaman ${index + 1} ${reader.title}`}
                  loading={index < 3 ? "eager" : "lazy"}
                  key={page}
                />
              ))}
            </div>
          )}

          <footer className="reader-footer">
            <p>{reader.notice}</p>
            <a href={reader.sourceUrl} target="_blank" rel="noreferrer">
              {reader.attribution} <ArrowIcon />
            </a>
          </footer>
        </section>
      )}
    </main>
  );
}
