# Arsitektur & Pemetaan Role — TubesTaniKu

## 1. Visi & Misi Produk

**TubesTaniKu** adalah platform web _agri-supply chain micro-hub_ untuk memutus rantai pasok panjang dari petani langsung ke pasar. Satu repository (`Sennn306/TubesTaniKu`) digunakan secara terpadu untuk tiga mata kuliah:

- **Pemrograman Aplikasi Web (PAW)** (Teori & Praktikum)
- **Kriptografi**
- **Keamanan Komputasi Siber (KKS)**

## 2. Tech Stack Utama

- **Frontend & Backend:** Next.js App Router, React, TypeScript, Tailwind CSS
- **Database & ORM:** PostgreSQL + Prisma ORM 7 (`prisma/schema.prisma`, `seed.ts`, `data-awal.ts`)
- **Validasi & API:** Zod (`skema.ts`, `skema-api.ts`), REST API `/api/v1/*`, standar error RFC 9457 (`api-problem.ts`)
- **Kriptografi:** Ed25519 (`src/batchSigner.ts` — tanda tangan digital batch), AES-256-GCM (`src/lib/aeadCipher.ts` — enkripsi terautentikasi), hash kata sandi lambat (`src/lib/password.ts`)
- **Pengujian:** Vitest (API & unit/kripto), Playwright (opsional E2E)
- **Infrastruktur & Hardening:** Docker non-root, Nginx/TLS, SSH key-only, Lynis >= 70, SBOM (`sbom.cdx.json`)

## 3. Struktur Direktori Saat Ini (dan Catatan Refactor)

- `prisma/` — skema database, migrasi, `data-awal.ts`, `seed.ts`
- `security/` — `access-tests.md`, `hardening-notes.md`, `image-scan-*.txt`, `lynis-*.txt`, `risk-register.md`, `sbom.cdx.json`
- `security/config/` — **PERLU CEK:** terdapat `00-hardening.con` dan `00-hardening.conf` (hapus yang typo)
- `src/app/api/v1/` — endpoint `batch-panen`, `batch-panen/[id]`, `quality-checks`
- `src/app/` — `batch/`, `katalog/`, `masuk/`, `qc/`, `tentang/`
- `src/components/` — komponen UI (**PERLU CEK:** `FormBatch Panen.tsx` mengandung spasi; rapikan ke `FormBatchPanen.tsx`)
- `src/lib/` — helper database, sesi, password, Zod, AEAD, API problem/serializer
- `src/batchSigner.ts` — **PERLU CEK:** pertimbangkan memindahkan ke `src/lib/batchSigner.ts` agar konsisten dengan `aeadCipher.ts`
- `src/test/` — `aeadCipher.test.ts`, `batchSigner.test.ts`, `password.test.ts`

## 4. Pemetaan Role & Matriks Hak Akses (RBAC)

Gunakan minimal 3 peran utama berikut sebagai acuan tunggal untuk autentikasi, otorisasi server, dan uji negatif (`security/access-tests.md` & `docs/keamanan.md`). _Catatan: sesuaikan nama enum di `prisma/schema.prisma` jika sudah berbeda._

| Fitur / Endpoint / Aksi                                              | Publik (Tanpa Sesi) |                 `PETANI`                 | `QC` (Petugas Micro-Hub) | `ADMIN` |
| :------------------------------------------------------------------- | :-----------------: | :--------------------------------------: | :----------------------: | :-----: |
| Lihat katalog publik & detail `/batch/[id]`                          |        Baca         |                   Baca                   |           Baca           |  Baca   |
| Lihat status verifikasi tanda tangan Ed25519                         |        Baca         |                   Baca                   |           Baca           |  Baca   |
| Tambah `BatchPanen` (`POST /api/v1/batch-panen` / `/katalog/tambah`) |     Tolak (401)     |          Boleh (milik sendiri)           |       Tolak (403)        |  Boleh  |
| Ubah / Hapus `BatchPanen` (`PATCH/DELETE /api/v1/batch-panen/[id]`)  |     Tolak (401)     | Hanya milik sendiri (selain itu 404/403) |       Tolak (403)        |  Boleh  |
| Buat / Ubah `QualityCheck` (`POST /api/v1/quality-checks` / `/qc`)   |     Tolak (401)     |               Tolak (403)                |          Boleh           |  Boleh  |
| Akses data sensitif terenkripsi AES-256-GCM                          |     Tolak (401)     |              Hanya miliknya              |     Sesuai tugas QC      |  Boleh  |
| Kirim ulasan katalog (`ulasan-actions.ts`)                           |     Tolak (401)     |             Boleh (terbatas)             |       Tolak (403)        |  Boleh  |
| Kelola user / rotasi kunci kriptografi                               |     Tolak (401)     |               Tolak (403)                |       Tolak (403)        |  Boleh  |

**Aturan Kepemilikan Data (Anti-IDOR):**

- Setiap mutasi `BatchPanen` oleh `PETANI` wajib memvalidasi `batch.pemilikId === session.userId` di sisi server (bukan sekadar menyembunyikan tombol di UI).
- Jika user mengakses ID batch milik orang lain, kembalikan `404` atau `403` tanpa membocorkan detail objek.

## 5. Daftar File Wajib di Repo (Target Final v1.0)

- `README.md`, `AI_LOG.md`, `ATTRIBUTION.md`, `LICENSE`, `.env.example`
- `KEPUTUSAN.md`, `EVALUASI.md` (Kriptografi)
- `docs/kebutuhan.md`, `docs/keterlacakan.md`, `docs/keamanan.md`, `docs/api/openapi.yaml`, `docs/evaluasi/`
- `security/asset-inventory.md`, `security/dfd.md`, `security/threat-model.md`, `security/risk-register.md`, `security/access-tests.md`, `security/sbom.cdx.json`
