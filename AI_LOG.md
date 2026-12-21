# AI Log - Komponen Kriptografi TaniKu (v0.1)

## Alat yang Digunakan

- Gemini (Google AI)

## Tujuan

Merancang modul Digital Signature (Ed25519) untuk keabsahan QR Code batch panen TaniKu serta menyusun skenario uji otomatis.

## Ringkasan Perintah & Output

- **Prompts:** Permintaan perancangan modul kriptografi dasar, pengujian otomatis, dan dokumentasi README sesuai rubrik Sub-CPMK 3.
- **Bagian yang Digunakan:** Struktur modul `batchSigner.ts`, pengujian `batchSigner.test.ts`, dan dokumentasi `README.md`.
- **Pemeriksaan:** Pengujian dijalankan menggunakan `npm test` dengan hasil 4/4 tes berhasil (_PASS_).

# AI Log - Bagian Pengembangan Web (TaniKu v0.1)

## 📅 Ringkasan Informasi Sesi

- **Fokus Utama:** Restrukturisasi Proyek Web (Next.js), Komponen UI, Dynamic Routes, Integrasi `localStorage`, dan Resolusi Konfigurasi TypeScript/Jest.
- **Hasil Akhir:** Rilis Antarmuka Web TaniKu v0.1 (Katalog Konsumen, Portal Agen QC, dan Detail Batch).

---

## 🛠️ Riwayat Interaksi & Diskusi Utama

### 1. Rekonstruksi Proyek Murni Modul 1

- **Permasalahan:** Terjadi konflik direktori dan struktur bawaan Next.js yang terikat dengan proyek terdahulu saat inisialisasi awal.
- **Instruksi Pengembang:** Menginginkan cara pembersihan total berbasis instruksi Modul 1 tanpa error.
- **Solusi AI:**
  - Mengamankan modul kriptografi `src/batchSigner.ts` dan folder `test/` ke direktori sementara.
  - Melakukan re-inisialisasi proyek menggunakan `npx create-next-app@latest tubestaniku` dengan memilih opsi _recommended defaults_ (TypeScript, Tailwind CSS, App Router, `@/*` path alias).
  - Mengembalikan modul kriptografi dan menyelaraskan dependensi `package.json`.

---

### 2. Resolusi Path Alias `@/*` dan Error Transpilation Component

- **Permasalahan:** Muncul galat `Cannot find module '@/data/mockBatches'` pada komponen `ProductCard.tsx` dan panel _Problems_ VS Code.
- **Solusi AI:**
  - Konfigurasi ulang `"baseUrl": "."` dan `"paths": { "@/*": ["./src/*"] }` pada `tsconfig.json`.
  - Mengatasi duplikasi folder `app/` di tingkat root yang bentrok dengan `src/app/`.
  - Memberikan instruksi _Restart TS Server_ di VS Code untuk memperbarui indeks modul TypeScript.

---

### 3. Pemahaman Konsep Dynamic Routes (`[id]`)

- **Pertanyaan Pengembang:** Mengonfirmasi sintaks penamaan folder `src/app/batch/[id]/page.tsx` pada Next.js App Router.
- **Penjelasan AI:** Menjelaskan bahwa nama folder berkurung siku `[id]` merupakan penanda _Dynamic Route_ dalam Next.js App Router untuk menangkap _URL parameter_ secara dinamis (misal: `/batch/BATCH-20261013-001`) melalui props `params.id`.

---

### 4. Integrasi Persistensi Data Lokal (`localStorage`)

- **Permasalahan:** Data panen baru yang di-submit melalui Portal Agen QC (`/qc`) tidak muncul secara otomatis di Katalog Utama (`/`).
- **Solusi AI:**
  - Menambahkan alur penyimpanan `localStorage.setItem('taniku_batches', ...)` pada penanganan formulir `src/app/qc/page.tsx`.
  - Mengubah `src/app/page.tsx` menjadi Client Component (`'use client'`) untuk membaca dan menggabungkan data `localStorage` dengan mock data statis secara dinamis saat _component mount_.

---

### 5. Penyelarasan Lingkungan Pengujian Kriptografi (Jest vs. Next.js SWC)

- **Permasalahan:** Eksekusi `npm test` mengalami kegagalan sintaks (`Unexpected token`) karena Jest membaca _Babel parser_ bawaan Next.js untuk memproses file TypeScript test.
- **Solusi AI:**
  - Memasang `ts-jest` dan `@types/jest` sebagai dependensi pengembangan.
  - Membuat berkas konfigurasi `jest.config.js` untuk menegaskan eksekusi pengujian berkas `.ts` secara khusus menggunakan `ts-jest`, memisahkan parser pengujian dari kompilator UI Next.js.

---

## 📈 Verifikasi Akhir Kualitas AI & Web

1. **Pengujian Kriptografi (Jest):** `PASS` (4 skenario uji lulus 100%).
2. **Kinerja & Aksesibilitas (Lighthouse):** Skor Accessibility ≥ 85 pada mode Desktop & Mobile.
3. **Respon Antarmuka:** Bebas galat konsol pada halaman Katalog (`/`), Portal Agen QC (`/qc`), dan Detail Batch (`/batch/[id]`).

---

## 📅 Sesi Keamanan & Komputasi Siber (14 Oktober 2026)

- **Fokus:** Analisis Ancaman & Risiko (Threat Modeling STRIDE & Risk Register) untuk Penanda `sec-0.1`.
- **Aktivitas:**
  1. Membuat `docs/sec/asset-inventory.md` untuk pemetaan komponen dan data sensitif TaniKu v0.1.
  2. Menyusun `docs/sec/dfd.md` dengan 2 Trust Boundary, ID Elemen DFD, dan penandaan Kriptografi Ed25519.
  3. Mengidentifikasi 10 ancaman spesifik berkategori STRIDE pada `docs/sec/threat-model.md`.
  4. Menyusun `docs/sec/risk-register.md` berisi evaluasi Likelihood/Impact berbasis kondisi nyata produk dan 5 rencana kontrol prioritas untuk Tugas 2 & 3.

  ***

# AI Log - (TaniKu v0.2)

## 📅 PAW (08 November 2026)

| Alat AI | Tujuan                                         | Ringkasan Perintah (Prompt)                                                                                                 | Bagian yang Dipakai / Diubah                                                                                                 | Cara Pemeriksaan & Verifikasi                                                                                                              |
| :------ | :--------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini  | Integrasi PostgreSQL & Server Actions Prisma 7 | "Lanjutkan Milestone 2 TaniKu dengan mengintegrasikan PostgreSQL dan Prisma 7 untuk entitas BatchPanen dan QualityCheck..." | Berkas `src/app/batch/actions.ts`, `src/app/katalog/actions.ts`, `src/app/katalog/ulasan-actions.ts`, dan `src/lib/data.ts`. | Menjalankan `npx prisma db seed`, memeriksa data di Prisma Studio (`npx prisma studio`), dan menguji operasi CRUD langsung via UI Next.js. |
| Gemini  | Pembuatan Komponen Form & Penanganan Galat     | "Buat komponen FormQualityCheck.tsx dan perbarui rute detail katalog untuk menangani Server Actions dan validasi Zod..."    | Berkas `src/components/FormQualityCheck.tsx` dan `src/app/katalog/[id]/page.tsx`.                                            | Memastikan tipe data valid via `npx tsc --noEmit` dan `npm run lint`, serta menguji pengiriman form input tidak sah pada browser.          |
| Gemini  | Penyusunan Dokumen Teknis & Skenario Uji       | "Susunkan file MD untuk dokumen teknis modul-06.md dan perbarui README.md sesuai kebutuhan Milestone 2..."                  | Berkas `docs/praktikum/modul-06.md` dan `README.md`.                                                                         | Menguji 10 skenario pengujian (8 CRUD + 2 Relasi Data) secara manual pada aplikasi dan memastikan seluruh skenario berstatus LULUS (100%). |

## Kriptografi AEAD (08 November 2026)

| Alat AI | Tujuan                                          | Ringkasan Perintah (Prompt)                                                                         | Bagian yang Dipakai / Diubah                                                          | Cara Pemeriksaan & Verifikasi                                                                                                               |
| :------ | :---------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------ |
| Gemini  | Pembuatan Modul Kriptografi AEAD & Skenario Uji | "Tujuan Melindungi kerahasiaan dan integritas data produk dengan enkripsi terautentikasi (AEAD)..." | Kode `src/lib/aeadCipher.ts`, `test/aeadCipher.test.ts`, dan struktur `KEPUTUSAN.md`. | Mengeksekusi pengujian otomatis `npx jest test/aeadCipher.test.ts` (4/4 passed) dan memverifikasi kegagalan dekripsi saat tag/kunci diubah. |

_Log ini disusun otomatis sebagai lampiran bukti transparansi penggunaan AI Assistant dalam pemenuhan Milestone 1 TaniKu._

## 📅 Keamanan Komputasi dan Siber — Tugas 2 (09 November 2026 / Milestone sec-0.2)

| Alat AI              | Tujuan                                           | Ringkasan Perintah (Prompt)                                                                                                            | Bagian yang Dipakai / Diubah                                                                                                                 | Cara Pemeriksaan & Verifikasi                                                                                                                                                           |
| :------------------- | :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini / Antigravity | Audit Keamanan OS & Peningkatan Indeks Lynis     | "Bantu analisis hasil Lynis baseline, lakukan hardening sistem operasi Debian/WSL2 untuk mencapai indeks minimal 70..."                | Konfigurasi drop-in SSH `/etc/ssh/sshd_config.d/00-hardening.conf`, `security/config/00-hardening.conf`, sysctl hardening, dan legal banner. | Menjalankan audit sistem dengan `lynis audit system --quick`, memverifikasi skor naik dari 62 ke 76 di `security/lynis-after.txt`.                                                      |
| Gemini / Antigravity | Hardening Container & Konfigurasi Runtime        | "Perbarui docker-compose.yml agar menerapkan least privilege non-root, capability drop, read-only filesystem, dan isolasi database..." | Berkas `docker-compose.yml`, `security/hardening-notes.md`.                                                                                  | Memeriksa UID container (`docker compose exec app id` = 1001), `CapEff: 0000000000000000`, uji coba tulis read-only (`touch /app/uji` ditolak), dan `sudo ss -tlpn` port 5432 tertutup. |
| Gemini / Antigravity | Implementasi Slow Hash & Matriks Kontrol Akses   | "Terapkan penyimpanan password slow hash dan susun dokumen access-tests.md dengan pengujian negatif sama banyaknya dengan positif..."  | Berkas `src/lib/password.ts`, `src/app/masuk/actions.ts`, `test/password.test.ts`, `security/access-tests.md`.                               | Mengeksekusi unit test `npm test` (12/12 passed), memverifikasi format scrypt PHC dan proteksi middleware/proxy pengalihan HTTP 307.                                                    |
| Gemini / Antigravity | Sinkronisasi Risk Register & Analisis Kerentanan | "Perbarui status kontrol pada risk-register.md merujuk ID risiko Tugas 1 dan siapkan dokumentasi residual risk Trivy..."               | Berkas `docs/sec/risk-register.md`, `security/risk-register.md`, `security/hardening-notes.md`.                                              | Memvalidasi seluruh rujukan ID risiko R-01 s/d R-05, TH-01 s/d TH-10, serta kesesuaian penanda milestone `sec-0.2`.                                                                     |

---

# AI Log - Modul 7: Debugging dan Telaah Kode

## 📅 Sesi Praktikum & Investigasi Galat (20 November 2026)

- **Alat yang Digunakan:** Google Gemini (Antigravity AI Assistant).
- **Fokus Utama:** Penelusuran galat hasil usulan AI pada Server Actions, validasi skema Zod, Prisma ORM, dan Client Component.

### Ringkasan Perintah & Potongan Kode dari AI

1. **Prompt 1:** _"Refaktor validasi formulir batch panen agar mendukung input select/boolean dari form HTML dan perbaiki server action hapus item agar lebih ringkas."_
   - Usulan AI: Menyarankan penggunaan `z.coerce.boolean()` untuk kolom boolean formulir dan membungkus `hapusBatchPanen` dalam blok `try...catch` tunggal yang memuat `redirect("/katalog")`.
2. **Prompt 2:** _"Tambahkan penghitung karakter sisa pada komponen formulir ulasan/catatan mutu di React."_
   - Usulan AI: Membuat state `sisa` dengan `useState(500)` dan efek `useEffect(() => { setSisa(500 - notes.length); }, [])`.

### Galat yang Ditemukan

1. **Galat Logika Koersi Boolean (Issue #11):** `z.coerce.boolean()` memanggil `Boolean("false")` yang bernilai `true`, sehingga pilihan false tidak pernah tersimpan ke basis data.
2. **Galat Navigasi Tertelan (Issue #12):** `redirect("/katalog")` di dalam blok `try` melempar `NEXT_REDIRECT` yang tertangkap blok `catch`, membatalkan pengalihan rute.
3. **Galat Penelanan Eksepsi Prisma (Issue #13):** Pelanggaran relasi foreign key `P2003` ditelan oleh `console.log("Gagal menghapus")` tanpa penanganan memadai (OWASP A10).
4. **Galat Sinkronisasi State React (Issue #14):** Larik dependensi `[]` pada `useEffect` menyebabkan penghitung karakter membeku pada angka 500 dan tidak pernah berkurang saat mengetik.

### Tindakan Koreksi dan Verifikasi

- Mengganti `z.coerce.boolean()` dengan `z.stringbool()` (Zod 4).
- Memindahkan `redirect()` ke luar blok `try...catch`.
- Menerapkan `prisma.$transaction` untuk penghapusan entitas berelasi secara atomik serta mengalirkan unhandled error ke error boundary `src/app/batch/[id]/error.tsx`.
- Menghapus `useState` sisa dan `useEffect`, menggunakan nilai turunan murni (_derived state_) saat render.
- Seluruh perbaikan diverifikasi dengan debugger VS Code (`--inspect`), DevTools Network, dan pengujian berulang 5/5 kali, serta lolos `npx tsc --noEmit` dan `npm run lint`.

Tujuan: Audit menyeluruh struktur repositori, kode sumber, konfigurasi keamanan, dan kepatuhan feedback dosen/KPI 3 mata kuliah (PAW, Kriptografi, KKS) ke dalam laporan berprioritas P0–P2.
File yang Dibuat: docs/audit-report.md (kode sumber belum diubah).
Cara Verifikasi: Memeriksa git status (hanya docs/audit-report.md yang ditambahkan) dan memvalidasi setiap rujukan baris kode/konfigurasi di dalam laporan terhadap kondisi aktual branch refactor/clean-setup.

Tujuan: Merapikan kebersihan struktur repositori (Fase 1), menggabungkan duplikat konfigurasi SSH hardening, menyelaraskan lokasi modul batchSigner.ts ke dalam src/lib/, menutup celah paket CRITICAL pada container stage runner, serta menghapus fallback secret hardcoded pada konfigurasi Docker Compose.
File yang Diubah / Dihapus:
Diubah: .gitignore, .env.example, security/config/00-hardening.conf, Dockerfile, docker-compose.yml, src/app/batch/[id]/page.tsx, test/batchSigner.test.ts
Dipindahkan: src/batchSigner.ts → src/lib/batchSigner.ts
Dihapus: security/config/00-hardening.con, docs/.next/**, docs/**/desktop.ini
Cara Verifikasi:
Menjalankan npx next typegen dan npx tsc --noEmit → lulus tanpa galat tipe (exit code 0).
Menjalankan npm run lint → lulus bersih tanpa warning/error ESLint (exit code 0).
Menjalankan npm test → 3/3 test suites lulus (12/12 tests PASS).

---

## Ringkasan Eksekusi Audit & Perbaikan Terpadu (Fase 1–4)

Bagian ini merangkum seluruh rangkaian perbaikan terstruktur pada branch `refactor/clean-setup` berdasarkan [`docs/audit-report.md`](docs/audit-report.md) (terakhir diperbarui 21 Desember 2026).

### Ringkasan Tahapan

| Tahap / Commit | Tujuan Utama | File Utama yang Dibuat / Diubah / Dihapus | Cara Verifikasi |
| :--- | :--- | :--- | :--- |
| **Audit Awal** (`docs/audit-report.md`) | Audit menyeluruh struktur repo, kode sumber, konfigurasi keamanan, dan kepatuhan feedback/KPI 3 mata kuliah (PAW, Kriptografi, KKS) ke prioritas P0–P2. | **Dibuat:** `docs/audit-report.md`. | `git status` dan validasi langsung temuan terhadap kode aktual di `refactor/clean-setup`. |
| **Fase 1 — Housekeeping & P0 Infra** (`db6b4e5`) | Membersihkan artefak build/OS dari indeks Git, menggabungkan duplikat SSH hardening, memindahkan `batchSigner.ts` ke `src/lib/`, menghapus `npm`/`corepack`/`yarn` dari stage `runner`, dan menghapus fallback secret hardcoded di Compose. | **Diubah:** `.gitignore`, `.env.example`, `security/config/00-hardening.conf`, `Dockerfile`, `docker-compose.yml`, `src/app/batch/[id]/page.tsx`, `test/batchSigner.test.ts`. **Dipindahkan:** `src/batchSigner.ts` → `src/lib/batchSigner.ts`. **Dihapus:** `security/config/00-hardening.con`, `docs/.next/**`, `docs/**/desktop.ini`. | `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, dan `npm test` (3/3 suite, 12/12 tes PASS). |
| **Fase 2 — Database, RBAC 3 Peran, Ed25519 & AES-256-GCM** (`aa05215`) | Menerapkan RBAC (`PETANI`, `QC`, `ADMIN`) & anti-IDOR berbasis PostgreSQL (`User`, `Session`, `pemilikId`), mengintegrasikan Ed25519 (rotasi/pencabutan `keyId`) dan AES-256-GCM fail-closed pada alur nyata (`encryptedFarmerPayout`), memperbaiki broken redirect `/katalog`, dan memakai data sintetis `@uji.local`. | **Dibuat:** `prisma/migrations/20261219133500_add_rbac_sessions_and_crypto/migration.sql`, `src/lib/rbac.ts`. **Diubah:** `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/data-awal.ts`, `src/lib/batchSigner.ts`, `src/lib/aeadCipher.ts`, `src/lib/sesi.ts`, `src/lib/skema.ts`, `src/lib/skema-api.ts`, `src/lib/api-problem.ts`, `src/lib/api-serializer.ts`, `src/proxy.ts`, `src/app/masuk/actions.ts`, `src/app/batch/actions.ts`, `src/app/batch/[id]/page.tsx`, `src/app/katalog/tambah/page.tsx`, `src/app/katalog/ulasan-actions.ts`, `src/app/qc/layout.tsx`, `src/app/api/v1/batch-panen/**`, `test/aeadCipher.test.ts`, `test/batchSigner.test.ts`. | Pengujian skema/migrasi Prisma, pemeriksaan guard RBAC/anti-IDOR, dan unit test kriptografi (rotasi/revokasi & AAD negatif). |
| **Fase 3 — UI A11y, Portal QC, API v1, Vitest, Open-Meteo & Re-scan Trivy** (`a0d966e`, `0f9f732`) | Memperbaiki aksesibilitas form (`aria-invalid`, `aria-describedby` kondisional, banner `role="status"`/`role="alert"`), menghubungkan `/qc` ke PostgreSQL, menambah endpoint REST `quality-checks` + pembaruan OpenAPI 3.1, mengintegrasikan Open-Meteo (`Suspense` + fallback), migrasi Jest → Vitest, serta scan ulang Trivy & SBOM. | **Dibuat:** `vitest.config.ts`, `src/lib/cuaca-microhub.ts`, `src/app/api/v1/batch-panen/[id]/quality-checks/route.ts`, `src/app/api/v1/quality-checks/route.ts`, `test/api-v1.test.ts`, `test/cuaca-microhub.test.ts`. **Diubah:** `package.json`, `package-lock.json`, `tsconfig.json`, `GEMINI.md`, `docs/api/openapi.yaml`, `src/components/Form*.tsx`, `src/app/qc/page.tsx`, `src/app/batch/[id]/page.tsx`, `security/image-scan-after.txt`, `security/sbom.cdx.json`. **Dihapus:** `jest.config.js`. | `npm test` (Vitest: 5 file, 25/25 tes PASS); `security/image-scan-after.txt` menunjukkan **0 CRITICAL**. |
| **Fase 4 — Dokumentasi Kripto, Siber & Finalisasi Repo** *(working tree saat ini)* | Melengkapi seluruh dokumentasi kriptografi, keamanan OWASP Top 10:2025, sinkronisasi RBAC/anti-IDOR, kebutuhan/keterlacakan/evaluasi, konsolidasi folder `security/`, penghapusan duplikat `modul-07.md`, dan penyeragaman `AI_LOG.md` (tanpa mengubah kode sumber aplikasi). | **Dibuat:** `KEPUTUSAN.md`, `docs/keamanan.md`, `docs/keterlacakan.md`, `EVALUASI.md`. **Diubah:** `README.md`, `security/asset-inventory.md`, `security/dfd.md`, `security/threat-model.md`, `security/risk-register.md`, `security/access-tests.md`, `docs/kebutuhan.md`, `AI_LOG.md`. **Dipindahkan/Rename:** `docs/sec/{asset-inventory,dfd,threat-model}.md` → `security/`, `AI_Log.md` → `AI_LOG.md`. **Dihapus:** `docs/sec/risk-register.md`, `docs/praktikum/modul-07.md`. | `git status --short` (memastikan tidak ada perubahan pada `src/`, `prisma/`, `test/`), pengecekan bebas rahasia, dan `npm test` (5/5 file, 25/25 tes PASS). |

### Catatan Alat AI pada Fase 4
- **Alat yang Digunakan:** Antigravity AI Assistant.
- **Ruang Lingkup:** Penyusunan dan sinkronisasi dokumen markdown saja (`KEPUTUSAN.md`, `README.md`, `security/*.md`, `docs/keamanan.md`, `docs/kebutuhan.md`, `docs/keterlacakan.md`, `EVALUASI.md`, `AI_LOG.md`); seluruh klaim teknis diverifikasi langsung terhadap kode sumber dan hasil uji Vitest.

