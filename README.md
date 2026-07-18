# DiTz Komik — Vercel Edition

Comic reader full-stack berbasis Next.js dengan API internal untuk merapikan beberapa provider menjadi satu format katalog dan reader.

## Yang sudah terpasang

- Katalog Internet Archive yang difilter ke `Public Domain Mark 1.0`
- Reader halaman melalui standar IIIF
- Adapter MangaDex untuk pencarian, daftar chapter, dan halaman baca
- Pencarian, detail komik, favorit lokal, mode halaman, dan mode vertikal
- Fallback katalog terkurasi ketika provider luar sedang tidak bisa dijangkau
- Tampilan responsif desktop dan mobile

## Menjalankan di komputer

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Deploy ke Vercel

1. Upload folder ini ke repository GitHub.
2. Pilih **Add New Project** di Vercel dan import repository tersebut.
3. Vercel akan mendeteksi framework Next.js secara otomatis.
4. Tambahkan `NEXT_PUBLIC_ENABLE_MANGADEX=true` hanya jika mode demo MangaDex ingin ditampilkan.
5. Tekan **Deploy**. Tidak ada API key berbayar yang diperlukan.

## Catatan penggunaan provider

Internet Archive digunakan sebagai provider utama. Endpoint katalog hanya meminta item yang metadata lisensinya bertanda Public Domain Mark 1.0. Tetap periksa metadata dan sumber setiap item sebelum memasukkannya ke katalog komersial permanen.

MangaDex dipasang sebagai adapter demonstrasi. Aturan API MangaDex mewajibkan kredit kepada MangaDex dan grup penerjemah, serta melarang iklan atau layanan berbayar pada aplikasi yang memakai API tersebut. Untuk produk komersial, atur `NEXT_PUBLIC_ENABLE_MANGADEX=false` dan gunakan komik original, berlisensi, atau public domain.

## Struktur penting

- `app/page.tsx` — katalog, detail, favorit, dan reader
- `app/api/catalog/route.ts` — adapter Internet Archive
- `app/api/reader/route.ts` — parser manifest IIIF
- `app/api/mangadex/route.ts` — adapter MangaDex
- `public/hero-neon-requiem.png` — ilustrasi hero original

## Pengembangan berikutnya

Tambahkan database, autentikasi, dashboard admin, dan object storage untuk mengubah prototype ini menjadi CMS komik lengkap. Arsitektur provider sudah dipisahkan agar konten milik sendiri dapat ditambahkan tanpa membongkar reader.
