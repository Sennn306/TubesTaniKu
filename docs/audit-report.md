# Laporan Audit Repositori & Kepatuhan KPI — TubesTaniKu

- **Tanggal Audit:** 19 Desember 2026
- **Branch Aktif:** `refactor/clean-setup` (HEAD: `6e13679`)
- **Tag Rilis Saat Ini:** `v0.1`, `v0.2`, `sec-0.1`, `sec-0.2`
- **Cakupan Audit:** `AGENTS.md`, `GEMINI.md`, seluruh berkas di `docs/`, `security/`, `prisma/`, `src/`, `test/`, `Dockerfile`, dan `docker-compose.yml`
- **Status Kode Sumber:** *Read-only audit* (belum ada kode sumber yang diubah pada tahap ini sesuai aturan **Mode Advisor Dulu** di `AGENTS.md`).

---

## 1. Ringkasan Eksekutif

Repositori **TubesTaniKu** telah memiliki fondasi Next.js 16 App Router, Prisma ORM 7 + PostgreSQL, validasi Zod v4, REST API `/api/v1` berstandar RFC 9457 (`openapi.yaml`), modul kriptografi dasar (`Ed25519` & `AES-256-GCM`), hashing kata sandi `scrypt`, serta pengerasan container/VM (`sec-0.2`).

Namun, terdapat **kesenjangan kritis (P0)** antara dokumentasi/modul yang berdiri sendiri dengan **integrasi nyata pada alur aplikasi**, terutama untuk memenuhi seluruh feedback dosen dan target Milestone `v0.3` / `v1.0` pada ketiga mata kuliah (**PAW**, **Kriptografi**, dan **KKS**):

1. **Otorisasi RBAC (`PETANI`, `QC`, `ADMIN`) & Anti-IDOR belum ada di kode:** Sesi hanya menyimpan `{ email, kedaluwarsa }` untuk 1 akun hardcoded, tanpa model `User`/`Role` dan tanpa `pemilikId` pada `BatchPanen`. Seluruh endpoint `/api/v1/*` dan Server Action `QualityCheck` bahkan dapat dimutasi tanpa autentikasi sama sekali.
2. **Integrasi Kriptografi Palsu / Belum Terhubung:**
   - Pada `/batch/[id]`, verifikasi Ed25519 selalu menghasilkan **"⚠ Tanda Tangan Tidak Valid"** karena `BatchPanen` di Prisma tidak memiliki kolom `signature`/`publicKeyId`, dan `batchSigner.ts` membangkitkan *ephemeral keypair* baru di memori setiap server restart.
   - Modul `src/lib/aeadCipher.ts` (`AES-256-GCM`) hanya dipakai di unit test Jest dan **sama sekali belum dipakai** di alur aplikasi nyata.
   - Berkas wajib **`KEPUTUSAN.md`** belum ada di repositori (meskipun disebut di `AI_Log.md`).
3. **Kebersihan Struktur Repo & Polusi Git Index:**
   - Folder build **`docs/.next/`** (ratusan file cache Turbopack), file OS `desktop.ini`, serta 213 file duplikat `.agents/`, `.claude/`, `.windsurf/` ikut ter-*commit* ke Git.
   - Terdapat duplikasi konfigurasi SSH **`security/config/00-hardening.con`** (14 baris, lengkap) vs **`security/config/00-hardening.conf`** (8 baris, terpotong), serta duplikasi folder `docs/sec/*` vs `security/*` dan `docs/praktikum/modul-07.md` vs `docs/praktikum/doktek-modul-07/modul-07.md`.

---

## 2. Hasil Pemeriksaan Poin Spesifik Struktur Repo

| Item Pemeriksaan | Kondisi Aktual di Repositori | Analisis & Rekomendasi |
| :--- | :--- | :--- |
| **`security/config/00-hardening.con` vs `00-hardening.conf`** | **Keduanya ada di Git, tetapi isinya TIDAK identik!**<br>• `00-hardening.con` memiliki **14 baris** lengkap (termasuk `AllowTcpForwarding no`, `AllowAgentForwarding no`, `ClientAliveCountMax 2`, `LogLevel VERBOSE`, `MaxSessions 2`, `TCPKeepAlive no`) yang sesuai dengan dokumentasi `security/hardening-notes.md` & `CTRL-05` di `risk-register.md`.<br>• `00-hardening.conf` hanya berisi **8 baris** pertama. | **Jangan langsung hapus `.con` tanpa merge!** Salin/gabungkan isi lengkap 14 baris dari `00-hardening.con` ke `00-hardening.conf`, baru hapus `00-hardening.con` yang typo ekstensi. |
| **Penamaan `FormBatch Panen.tsx`** | Di filesystem & Git saat ini namanya **sudah bersih tanpa spasi**: `src/components/FormBatchPanen.tsx` (sejak commit `cd83fd4`). Referensi nama berspasi hanya tersisa di catatan `AGENTS.md` dan `docs/architecture.md`. | Tidak perlu *rename* file komponen. Cukup perbarui catatan `PERLU CEK` di `docs/architecture.md` setelah verifikasi, namun perbaiki **isu aksesibilitas & UX** di dalam `FormBatchPanen.tsx` (lihat P1). |
| **Lokasi `src/batchSigner.ts`** | Masih berada di root `src/batchSigner.ts` (tanpa penanda `import "server-only"`), sedangkan modul kriptografi lainnya (`aeadCipher.ts`, `password.ts`) berada di `src/lib/`. Diimpor oleh `src/app/batch/[id]/page.tsx` (`@/batchSigner`) dan `test/batchSigner.test.ts` (`../src/batchSigner`). | Pindahkan ke **`src/lib/batchSigner.ts`** agar selaras dengan lapisan *Cryptographic Service Layer* di `src/lib/`, perbarui path impor di `page.tsx`, `actions.ts`, `test/`, dan matriks di `GEMINI.md` / `docs/architecture.md`. |
| **Artefak Sampah Terlacak di Git (`git ls-files`)** | • **`docs/.next/`**: Build cache Turbopack ter-*commit* ke Git karena `.gitignore` menggunakan `/.next/` (anchored ke root saja).<br>• **`desktop.ini`**: 4 file metadata Windows di `docs/lighthouse/`, `docs/responsiveTest/`, `docs/praktikum/doktek-modul-06/dokumentasi/`.<br>• **Duplikasi dokumen**: `docs/sec/*` vs `security/*` (`asset-inventory.md`, `dfd.md`, `threat-model.md` belum ada di `security/`; `risk-register.md` duplikat di keduanya), dan `docs/praktikum/modul-07.md` duplikat dengan `docs/praktikum/doktek-modul-07/modul-07.md`.<br>• **Penamaan `AI_Log.md`**: Casing berbeda dari target wajib `AI_LOG.md` (sensitif di Linux/CI). | Bersihkan lewat `git rm -r --cached docs/.next` dan `desktop.ini`, perbarui `.gitignore` (`**/.next/`, `desktop.ini`), konsolidasikan dokumen keamanan ke `security/`, hapus duplikat `modul-07.md`, dan seragamkan nama `AI_LOG.md`. |
| **Zero Secrets & Data Sintetis (`AGENTS.md` Aturan #3)** | • `docker-compose.yml` baris 19 memiliki fallback kunci hex hardcoded `ENCRYPTION_KEY:-0123456789abcdef...` dan password DB default `postgres`.<br>• `.env.example` memakai `pengelola@tubestaniku.com` & `tubestaniku123` (bukan domain sintetis `@uji.local`).<br>• `prisma/data-awal.ts` memakai nama tokoh nyata (`"Joko Widodo"`). | Hapus fallback kunci enkripsi default di `docker-compose.yml` agar *fail-closed* jika `.env` belum diisi, gunakan akun sintetis `@uji.local` di `.env.example` & seed, serta ganti nama tokoh nyata di `data-awal.ts`. |

---

## 3. Pemetaan Feedback Dosen (`docs/kpi-*.md`) vs Kondisi Kode Aktual

### A. Pemrograman Aplikasi Web (`docs/kpi-paw.md`)

1. **Feedback Tugas 1:** *"Hubungkan pesan validasi dengan kolom isian (`aria-describedby` / inline field error) dan lengkapi pemberitahuan keberhasilan formulir."*
   - **Temuan Aktual:**
     - `src/components/FormQualityCheck.tsx`: Tiga kolom (`inspectorName`, `score`, `notes`) **sama sekali belum memiliki** atribut `aria-invalid` maupun `aria-describedby` yang menunjuk ke elemen `<p id="...">` pesan error-nya. Notifikasi sukses (`state.pesan`) belum memiliki `role="status"` / `aria-live="polite"`, dan menggunakan warna hijau statis sehingga jika `state.pesan` berisi pesan gagal (`"Batch panen tidak ditemukan."` pada `P2003`), teks error justru tampil berwarna hijau!
     - `src/components/FormBatchPanen.tsx` & `FormMasuk.tsx`: Memasang `aria-describedby="galat-..."` secara permanen meskipun tidak ada error (elemen `<p>` dirender kosong), serta `simpanBatchPanen` langsung melakukan `redirect("/katalog")` ke rute `/katalog` yang **tidak memiliki `page.tsx` (404 Not Found!)** tanpa pernah menampilkan banner/toast pemberitahuan keberhasilan formulir, dan tidak mengembalikan `nilai` input sebelumnya saat validasi gagal.
2. **Feedback Tugas 2:** *"Pertahankan kesesuaian implementasi Milestone 2 dengan kegiatan praktikum."*
   - **Temuan Aktual:**
     - Terdapat **rute rusak (broken redirect)**: `simpanBatchPanen` dan `hapusBatchPanen` di `src/app/batch/actions.ts` me-redirect ke `redirect("/katalog")`, padahal tidak ada berkas `src/app/katalog/page.tsx` (katalog utama ada di `src/app/page.tsx` yakni `/`). Hal ini menyebabkan **HTTP 404** setiap kali pengguna berhasil menambah atau menghapus batch panen!
     - Halaman `/qc` (`src/app/qc/page.tsx`) masih merupakan kode warisan `v0.1` yang menyimpan objek format lama ke `localStorage` (`taniku_batches`) dengan opsi komoditas berbeda (`Cabai Merah Keriting`, `Bawang Merah`) yang tidak pernah dibaca oleh katalog `/` (yang kini membaca PostgreSQL) dan tidak memanggil `batchSigner.ts` maupun Prisma.

### B. Kriptografi (`docs/kpi-kripto.md`)

1. **Feedback Tugas 1:** *"Lengkapi dokumentasi kebutuhan kriptografi, alur komponen, dan pembangkitan kunci untuk mendukung implementasi Ed25519 yang sudah tersedia (`src/batchSigner.ts`)."*
   - **Temuan Aktual:**
     - `README.md` telah ditimpa untuk fokus Milestone 2 (Prisma/PostgreSQL) sehingga **kehilangan** tabel kebutuhan kriptografi (minimal 3 data -> tujuan keamanan -> prioritas), diagram/spesifikasi masukan-proses-keluaran, representasi data, dan penjelasan pembangkitan kunci CSPRNG.
     - Lebih parah lagi, di kode aplikasi (`src/app/batch/actions.ts` & `POST /api/v1/batch-panen`), pembuatan `BatchPanen` **belum menandatangani data** menggunakan `signBatchData`, skema Prisma `BatchPanen` **tidak punya kolom `signature`**, dan `src/batchSigner.ts` baris 24 memanggil `const defaultKeyPair = generateQCAgentKeyPair()` di memori setiap modul dimuat. Akibatnya, di halaman `/batch/[id]`, `(batch as { signature?: string }).signature ?? ""` selalu bernilai string kosong `""`, sehingga **seluruh batch di database selalu berstatus `⚠ Tanda Tangan Tidak Valid`**.
2. **Feedback Tugas 2:** *"Pastikan rilis memuat komponen AEAD (AES-256-GCM) atau MAC (bukan hanya komponen tanda tangan Tugas 1) beserta file `KEPUTUSAN.md`."*
   - **Temuan Aktual:**
     - Berkas **`KEPUTUSAN.md` tidak ditemukan** di seluruh repositori maupun riwayat Git.
     - Modul `src/lib/aeadCipher.ts` sudah dibuat dan diuji di `test/aeadCipher.test.ts` (4 tes), tetapi **belum terintegrasi sama sekali** di alur aplikasi/database (dead code di produksi), serta belum ada uji negatif saat **AAD dimodifikasi** atau `ENCRYPTION_KEY` kosong/salah panjang (fail-closed test).

### C. Keamanan Komputasi Siber (`docs/kpi-siber.md`)

1. **Feedback Tugas 1:** *"Sesuaikan DFD dengan penggunaan data contoh. Hubungkan penyimpanan lokal dan verifikasi tanda tangan (Ed25519) ke antarmuka."*
   - **Temuan Aktual:**
     - `docs/sec/dfd.md`, `asset-inventory.md`, dan `threat-model.md` masih menggambarkan arsitektur `v0.1` murni berbasis `localStorage` tanpa PostgreSQL, tanpa Server Actions/REST API `/api/v1`, tanpa komponen `AES-256-GCM`, tanpa `scrypt` session auth, dan berada di folder `docs/sec/` alih-alih `security/` (sebagaimana disyaratkan di `docs/kpi-siber.md` & `docs/architecture.md`).
     - Di antarmuka: `/qc` menulis ke `localStorage` tanpa tanda tangan Ed25519 dan tidak tampil di UI katalog `/`, sementara `/batch/[id]` membaca PostgreSQL tanpa menyimpan tanda tangan sehingga verifikasi Ed25519 selalu gagal. Aliran data di DFD, penyimpanan aktual, data contoh (`seed.ts` / `mockBatches.ts`), dan tampilan verifikasi UI saling terputus.
2. **Feedback Tugas 2:** *"Terapkan pembatasan peran (RBAC) pada operasi panen dan lanjutkan perbaikan temuan `CRITICAL` sesuai catatan risiko sisa."*
   - **Temuan Aktual:**
     - **RBAC belum diimplementasikan di kode!** Matriks di `security/access-tests.md` mengklaim pemisahan peran *Petani*, *Agen QC*, dan *Pengelola/Admin*, tetapi kode `src/lib/sesi.ts` hanya menyimpan `email` tanpa `role` maupun `userId`, `src/app/masuk/actions.ts` hanya mengenal **1 akun tunggal** (`DEMO_EMAIL`), dan:
       - `POST /api/v1/batch-panen`, `PATCH /api/v1/batch-panen/[id]`, `DELETE /api/v1/batch-panen/[id]` **sama sekali tidak mengecek sesi atau role** (publik bisa menambah, mengubah, dan menghapus batch panen!).
       - `tambahQualityCheck` dan `hapusQualityCheck` di `src/app/katalog/ulasan-actions.ts` **sama sekali tidak mengecek `bacaSesi()` atau role `QC`/`ADMIN`** (pengunjung anonim bisa menambah dan menghapus inspeksi mutu!).
       - `src/proxy.ts` hanya memproteksi `/katalog/tambah` dan `/batch/tambah`, tidak memproteksi `/qc`.
       - Tidak ada validasi kepemilikan `batch.pemilikId === session.userId` (**kerentanan IDOR**).
     - **Temuan `CRITICAL` pada Trivy (`security/image-scan-after.txt`):** Masih terdapat **1 `CRITICAL` (`CVE-2026-59873` pada `usr/local/lib/node_modules/npm/node_modules/tar` v6.2.1)** yang berasal dari instalasi global `npm`/`corepack`/`yarn` bawaan `node:20-alpine` di stage `runner`. Karena aplikasi production menggunakan Next.js `output: "standalone"` (`CMD ["node", "server.js"]`), `npm`, `yarn`, dan `corepack` **sama sekali tidak dibutuhkan** pada stage `runner` di `Dockerfile` dan dapat dihapus (`rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /opt/yarn*`) sehingga jumlah kerentanan `CRITICAL` turun menjadi **0 mutlak**!

---

## 4. Daftar Temuan & Prioritas Perbaikan (P0 – P2)

### Prioritas P0 — Kritis / Blocker (Feedback Dosen, Celah Keamanan Aktif, Fitur Rusak)

| ID | Area / Matkul | Temuan Kritis | Bukti File / Lokasi | Tindakan Perbaikan yang Direkomendasikan |
| :--- | :--- | :--- | :--- | :--- |
| **P0-01** | **PAW, KKS** | **Tidak ada RBAC (`PETANI`, `QC`, `ADMIN`) & Anti-IDOR; API & Action QC terbuka tanpa autentikasi.** Mutasi REST API dan `QualityCheck` tidak memeriksa sesi maupun peran pengguna. | `prisma/schema.prisma`, `src/lib/sesi.ts`, `src/app/masuk/actions.ts`, `src/app/katalog/ulasan-actions.ts`, `src/app/api/v1/**`, `src/proxy.ts` | Tambahkan model `User` + enum `Role` (`PETANI`, `QC`, `ADMIN`) serta relasi `pemilikId` pada `BatchPanen` di Prisma; simpan `userId` & `role` di sesi server; terapkan guard otorisasi + cek kepemilikan (anti-IDOR `401`/`403`) di **seluruh** Server Actions, REST API `/api/v1/*`, dan `/qc`. |
| **P0-02** | **Kripto, KKS, PAW** | **Penandatanganan & Verifikasi Ed25519 terputus dari alur database & manajemen kunci.** `BatchPanen` tidak menyimpan `signature`/`keyId`, dan kunci Ed25519 bersifat *ephemeral* di memori sehingga UI `/batch/[id]` selalu menampilkan tanda tangan tidak valid. | `src/batchSigner.ts`, `prisma/schema.prisma`, `src/app/batch/actions.ts`, `src/app/batch/[id]/page.tsx`, `prisma/seed.ts` | Pindahkan ke `src/lib/batchSigner.ts` (+ `import "server-only"`), kelola pasangan kunci Ed25519 dari environment variable (dengan dukungan `keyId` untuk rotasi/pencabutan kunci sesuai Tugas 3 Kripto), simpan `signature` & `keyId` di `BatchPanen` saat create/update/seed, dan verifikasi secara nyata di `/batch/[id]` & API. |
| **P0-03** | **Kripto, KKS** | **Modul AEAD `AES-256-GCM` belum terpasang di alur nyata & `KEPUTUSAN.md` belum ada.** Melanggar langsung Feedback Dosen Kriptografi Tugas 2 & Tugas 3. | `src/lib/aeadCipher.ts`, *(missing)* `KEPUTUSAN.md`, `docker-compose.yml` | Integrasikan `aeadCipher.ts` pada data sensitif nyata (misal catatan rahasia internal QC / kontak/payout petani dengan AAD terikat `batchId`/`userId`, fail-closed), hapus default key hardcoded di `docker-compose.yml`, dan buat **`KEPUTUSAN.md`** lengkap (kebutuhan -> mekanisme -> parameter IV/Tag/AAD -> perbandingan >= 2 alternatif -> manajemen & rotasi kunci). |
| **P0-04** | **PAW** | **Redirect ke `/katalog` menghasilkan `404 Not Found` setelah tambah/hapus Batch Panen.** Rute katalog sebenarnya adalah `/` (`src/app/page.tsx`), bukan `/katalog`. | `src/app/batch/actions.ts` (baris 48–49, 62–63) | Arahkan redirect setelah tambah batch ke halaman detail `/batch/${created.id}?status=created` (atau `/?status=created` / `/katalog` jika dibuat halaman katalog khusus) sehingga bebas 404 sekaligus menampilkan **notifikasi sukses formulir** (menjawab Feedback Tugas 1 PAW). |
| **P0-05** | **KKS** | **Penutupan temuan `CRITICAL` (`CVE-2026-59873` pada `tar`) di Container Image.** Saat ini masih menyisakan 1 `CRITICAL` pada paket `npm` bawaan base image. | `Dockerfile`, `security/image-scan-after.txt`, `security/hardening-notes.md` | Hapus paket `npm`, `npx`, `corepack`, dan `/opt/yarn*` pada stage `runner` di `Dockerfile` (karena mode standalone hanya butuh binary `node`), jalankan ulang scan Trivy & SBOM untuk mencapai **0 `CRITICAL`**, dan mutakhirkan dokumentasi risiko sisa. |
| **P0-06** | **Semua** | **Polusi Git Index (`docs/.next/`, `desktop.ini`) & Bug Duplikat `00-hardening.con`.** Ratusan file build cache masuk ke repo, dan `00-hardening.conf` kehilangan 6 baris aturan pengerasan dibanding `00-hardening.con`. | `docs/.next/**`, `**/desktop.ini`, `security/config/00-hardening.con`, `security/config/00-hardening.conf`, `.gitignore` | Gabungkan 14 baris lengkap ke `security/config/00-hardening.conf` lalu hapus `00-hardening.con`; hapus `docs/.next/` dan `desktop.ini` dari indeks Git serta perketat `.gitignore`. |

---

### Prioritas P1 — Tinggi (Feedback Dosen UI/A11y, Konsistensi Arsitektur, TestRunner & API Milestone v0.3)

| ID | Area / Matkul | Temuan | Bukti File / Lokasi | Tindakan Perbaikan yang Direkomendasikan |
| :--- | :--- | :--- | :--- | :--- |
| **P1-01** | **PAW** | **Aksesibilitas Formulir (`aria-describedby`, `aria-invalid`) & Notifikasi Sukses belum konsisten.** `FormQualityCheck.tsx` belum menghubungkan pesan error ke field dengan `aria-describedby`, pesan gagal berwarna hijau, dan `FormBatchPanen.tsx` belum mempertahankan nilai input (`status.nilai`) saat gagal validasi serta merender `aria-describedby` ke elemen kosong. | `src/components/FormQualityCheck.tsx`, `src/components/FormBatchPanen.tsx`, `src/components/FormMasuk.tsx`, `src/app/batch/actions.ts` | Pasang `aria-invalid={Boolean(error)}` dan `aria-describedby` kondisional pada seluruh input di ketiga form; bedakan styling banner sukses vs galat (`role="status"` vs `role="alert"`); kembalikan `nilai` input aman pada Server Action saat validasi gagal; tambahkan banner sukses setelah submit berhasil. |
| **P1-02** | **KKS, PAW** | **Desinkronisasi DFD, Portal `/qc`, dan Penyimpanan Data.** `docs/sec/*` masih di luar `security/` dan memakai arsitektur `v0.1` (`localStorage` saja), sedangkan `/qc/page.tsx` masih menulis ke `localStorage` tanpa terhubung ke katalog/DB/Ed25519. | `docs/sec/*`, `security/*`, `src/app/qc/page.tsx`, `src/data/mockBatches.ts` | Konsolidasikan `asset-inventory.md`, `dfd.md`, `threat-model.md`, dan `risk-register.md` ke folder `security/`; perbarui DFD & inventaris aset agar mencerminkan alur aktual (PostgreSQL, REST API `/api/v1`, Ed25519, AES-256-GCM, scrypt RBAC, data contoh seed); selaraskan `/qc` dengan alur RBAC `QC` yang terhubung ke DB/verifikasi nyata. |
| **P1-03** | **PAW** | **Cakupan Endpoint REST API `/api/v1/*` & OpenAPI untuk `QualityCheck` dan Auth.** Saat ini ada 3 route file (6 operasi HTTP), belum ada endpoint mutasi `POST /api/v1/quality-checks` (atau `POST /api/v1/batch-panen/[id]/quality-checks`) sebagaimana tercantum di matriks RBAC `docs/architecture.md`, dan `openapi.yaml` masih `security: []`. | `src/app/api/v1/**`, `docs/api/openapi.yaml`, `src/app/api/v1/batch-panen/route.ts` | Tambahkan endpoint mutasi `QualityCheck` (sehingga CRUD API lengkap & melampaui minimal 5 endpoint), hapus fungsi duplikat `serialisasiBatch` lokal di `batch-panen/route.ts` (gunakan `src/lib/api-serializer.ts`), dan perbarui `docs/api/openapi.yaml` dengan skema `securitySchemes` cookie/bearer + respons `401`/`403` RFC 9457. |
| **P1-04** | **PAW, Kripto** | **Standarisasi Test Runner (Jest vs Vitest) & Kurangnya Pengujian Otomatis API + Kripto.** `AGENTS.md`, `docs/architecture.md`, dan `docs/kpi-paw.md` mewajibkan **Vitest** untuk minimal 5 endpoint API, sementara `package.json` & `GEMINI.md` saat ini masih memakai **Jest** dengan 12 unit test (belum ada tes API sama sekali, belum ada tes rotasi kunci Ed25519 & AAD tampering AEAD). | `package.json`, `jest.config.js`, `test/*.test.ts` | Migrasikan (atau selaraskan) test suite ke **Vitest** agar mendukung pengujian Route Handlers Next.js App Router (`/api/v1/*` untuk >= 5 endpoint, kasus normal & error/401/403/422) sekaligus mencakup >= 8 skenario uji kriptografi (Ed25519, rotasi kunci, AES-256-GCM + AAD negatif, `scrypt`). |
| **P1-05** | **PAW** | **Integrasi Layanan Eksternal Gratis/Sandbox Nyata (`v0.3` Bagian A).** KPI PAW Tugas 3 mensyaratkan minimal 1 layanan eksternal gratis/sandbox terintegrasi nyata dengan indikator loading & penanganan gagal (*fallback*). | `docs/kpi-paw.md` (baris 32), `src/app/**` | Integrasikan 1 API publik relevan pertanian tanpa API key rahasia (misalnya prakiraan cuaca/kelembapan micro-hub dari **Open-Meteo API** untuk rekomendasi penyimpanan pascapanen di halaman detail batch/katalog) lengkap dengan `Suspense`/loading skeleton dan *graceful error fallback*. |
| **P1-06** | **Kripto, PAW** | **Dokumentasi Kriptografi di `README.md` & Zero-Secret Hygiene.** `README.md` kehilangan tabel kebutuhan kriptografi & rancangan komponen Tugas 1, dan contoh akun/data awal belum sepenuhnya memakai standar data sintetis `@uji.local`. | `README.md`, `.env.example`, `prisma/data-awal.ts` | Lengkapi bagian Arsitektur Kriptografi di `README.md` (tabel >= 3 data -> tujuan keamanan -> prioritas, alur I/O Ed25519 & AES-256-GCM, pembangkitan kunci CSPRNG), gunakan akun demo `@uji.local` (`petani@uji.local`, `qc@uji.local`, `admin@uji.local`) di `.env.example` & seed, dan ganti nama tokoh nyata di `data-awal.ts`. |

---

### Prioritas P2 — Menengah (Kelengkapan Milestone v0.3 Akhir & Persiapan Final Project v1.0)

| ID | Area / Matkul | Temuan | Bukti File / Lokasi | Tindakan Perbaikan yang Direkomendasikan |
| :--- | :--- | :--- | :--- | :--- |
| **P2-01** | **PAW, KKS** | **Dokumen Keamanan Aplikasi (`docs/keamanan.md`) & Pembaruan Uji Akses (`security/access-tests.md`).** `docs/keamanan.md` belum ada (wajib untuk identifikasi >= 5 kategori **OWASP Top 10:2025**, mitigasi, dan uji negatif: tanpa sesi, salah peran, IDOR objek orang lain). | *(missing)* `docs/keamanan.md`, `security/access-tests.md` | Buat `docs/keamanan.md` yang memetakan >= 5 kategori OWASP Top 10:2025 pada TaniKu dan sinkronkan hasil uji positif:negatif (1:1) untuk 3 peran (`PETANI`, `QC`, `ADMIN`) + anti-IDOR dengan `security/access-tests.md`. |
| **P2-02** | **KKS** | **Artefak Milestone `sec-0.3` (Jaringan, Backup, Logging & Incident Response).** Belum terdapat dokumentasi/skrip pendukung untuk firewall/TLS/`gitleaks`, uji pemulihan backup DB dengan waktu tercatat, logging terpusat + 3 skenario deteksi serangan, serta playbook Incident Response (RTO/RPO). | `security/` | Siapkan skrip/konfigurasi reverse proxy TLS (Nginx), prosedur backup-restore PostgreSQL + log waktu pemulihan, structured security event logger di aplikasi (untuk gagal login berulang, pelanggaran RBAC/IDOR, kegagalan verifikasi signature/AEAD), dan dokumen playbook IR + pemetaan MITRE ATT&CK di `security/`. |
| **P2-03** | **PAW, Kripto, KKS** | **Berkas Tata Kelola & Evaluasi Rilis Final `v1.0` belum tersedia.** Beberapa berkas wajib di `docs/architecture.md` Bagian 5 belum dibuat, dan `docs/kebutuhan.md` belum memiliki kolom *Prioritas* serta *Kriteria Penerimaan*. | `docs/kebutuhan.md`, *(missing)* `docs/keterlacakan.md`, `EVALUASI.md`, `docs/evaluasi/`, `ATTRIBUTION.md`, `LICENSE`, `.github/workflows/` | Lengkapi kolom prioritas & kriteria penerimaan di `docs/kebutuhan.md`; buat `docs/keterlacakan.md` (matriks FR/NFR -> kode -> test -> Kripto & KKS), `EVALUASI.md`, kerangka 4 dimensi evaluasi di `docs/evaluasi/` (Fungsionalitas, SUS Indonesia, Lighthouse CWV, Keamanan), `ATTRIBUTION.md`, `LICENSE`, dan GitHub Actions CI (`lint`, `test`, `build`). |
| **P2-04** | **Kerapian Repo** | **Redundansi Folder Skills Agent & Dokumen Praktikum Ganda.** 213 file referensi skill Prisma terduplikasi identik di 3 folder (`.agents/`, `.claude/`, `.windsurf/`), `docs/praktikum/modul-07.md` duplikat dengan `docs/praktikum/doktek-modul-07/modul-07.md`, dan `AI_Log.md` belum memakai huruf kapital `AI_LOG.md`. | `.agents/`, `.claude/`, `.windsurf/`, `docs/praktikum/`, `AI_Log.md` | Rapikan duplikasi `modul-07.md`, rename `AI_Log.md` -> `AI_LOG.md` (via `git mv` dua tahap di Windows agar terdeteksi Git), dan putuskan apakah folder `.claude/` & `.windsurf/` perlu di-untrack jika tim hanya menggunakan satu konvensi skill. |

---

## 5. Usulan Urutan Eksekusi (Roadmap Perbaikan) & Keputusan Desain (Mode Advisor)

Sesuai **Aturan Emas #1 (`AGENTS.md`)**, sebelum melakukan perubahan kode sumber pada tahap berikutnya, terdapat **3 keputusan arsitektural utama** yang perlu Anda konfirmasi:

### Keputusan 1: Skema Autentikasi & RBAC (`P0-01`)
- **Opsi A (Direkomendasikan — Tabel `User` & `Session` di PostgreSQL/Prisma):**
  Menambahkan model `User` (`id`, `email`, `name`, `passwordHash`, `role: PETANI | QC | ADMIN`) dan relasi `pemilikId` pada `BatchPanen`, disertai seeding 3 akun sintetis (`petani@uji.local`, `qc@uji.local`, `admin@uji.local`). Sesi dapat disimpan di tabel `Session` Prisma (atau signed HttpOnly session cookie / DB store).
  - *Kelebihan:* Memenuhi penuh KPI PAW (relasi & auth nyata), KKS (RBAC 3 role + slow hash `scrypt` per user di DB + anti-IDOR nyata `pemilikId`), dan tahan restart container.
  - *Trade-off:* Membutuhkan 1 migrasi Prisma baru (`prisma migrate dev`).
- **Opsi B (Statis Multi-Akun di Memori / Env tanpa Tabel `User`):**
  Mendefinisikan 3 akun demo statis (`PETANI`, `QC`, `ADMIN`) di konfigurasi server + menyimpan string `ownerEmail` pada `BatchPanen`.
  - *Kelebihan:* Perubahan skema DB lebih kecil.
  - *Trade-off:* Kurang realistis untuk penilaian Final Project (`v1.0`) ketiga mata kuliah dan sesi in-memory hilang saat container restart.

### Keputusan 2: Objek Data yang Dienkripsi AEAD `AES-256-GCM` (`P0-03`)
- **Opsi A (Direkomendasikan — Catatan Audit Internal / Kontak & Rekening Payout Petani pada `BatchPanen` / `QualityCheck`):**
  Menambahkan kolom terenkripsi (misal `encryptedFarmerContact` / `encryptedInternalNote`) yang dienkripsi otomatis dengan `aeadCipher.ts` menggunakan AAD kontekstual (`batch:<id>:owner:<pemilikId>`), hanya didekripsi di server untuk role yang berhak (`PETANI` pemilik, `QC` bertugas, atau `ADMIN`), dan *fail-closed* bila tag/AAD/kunci tidak valid.
  - *Kelebihan:* Sangat logis secara bisnis rantai pasok (melindungi PII nomor telepon/rekening pembayaran petani dari katalog publik — selaras langsung dengan ancaman **`TH-07`** di `threat-model.md`!), memenuhi KPI Kriptografi Tugas 2 & 3 serta matriks RBAC di `docs/architecture.md` baris 43.
  - *Trade-off:* Menambah field ciphertext pada model Prisma & tampilan kondisional terproteksi di halaman detail batch.
- **Opsi B (Enkripsi Sesi Cookie Payload saja):**
  Menggunakan `aeadCipher.ts` hanya untuk mengenkripsi token cookie sesi.
  - *Kelebihan:* Tanpa perubahan skema Prisma.
  - *Trade-off:* Tidak menjawab baris matriks RBAC *"Akses data sensitif terenkripsi AES-256-GCM (Hanya miliknya / Sesuai tugas QC / Admin)"* di `docs/architecture.md` dan kurang terlihat saat demo produk 3 menit.

### Keputusan 3: Standarisasi Test Runner (`P1-04`)
- **Opsi A (Direkomendasikan — Migrasi Penuh dari Jest ke Vitest):**
  Mengganti `jest` + `ts-jest` dengan `vitest`, memigrasikan 3 file test kriptografi yang ada (sintaks `describe`/`test`/`expect` 100% kompatibel), dan menambahkan test otomatis untuk >= 5 endpoint `/api/v1/*` + RBAC + rotasi kunci.
  - *Kelebihan:* Mematuhi secara eksplisit KPI PAW Tugas 3 (*"Pengujian otomatis Vitest untuk minimal 5 endpoint"*), `AGENTS.md`, dan `docs/architecture.md`; jauh lebih cepat dan kompatibel native dengan ESM/TypeScript Next.js 16 tanpa masalah parser SWC/Babel.
  - *Trade-off:* Memperbarui `package.json`, menghapus `jest.config.js` menjadi `vitest.config.ts`, dan menyelaraskan bagian Testing di `GEMINI.md`.
- **Opsi B (Menjalankan Jest + Vitest berdampingan):**
  Membiarkan Jest untuk `test/*.test.ts` lama dan memasang Vitest khusus untuk tes API.
  - *Kelebihan:* Tidak menyentuh konfigurasi Jest lama.
  - *Trade-off:* Menambah beban `node_modules` (potensi kerentanan Trivy baru) dan membingungkan perintah `npm test` saat penilaian klon bersih.

---

### Urutan Fase Eksekusi Setelah Konfirmasi
1. **Fase 1 (Housekeeping & P0 Infra):** Bersihkan `docs/.next/`, `desktop.ini`, merge & hapus `00-hardening.con`, pindahkan `src/batchSigner.ts` -> `src/lib/batchSigner.ts`, perbaiki `Dockerfile` (0 `CRITICAL`), hapus fallback secret di `docker-compose.yml`.
2. **Fase 2 (Database, RBAC, & Kriptografi Inti — P0):** Migrasi Prisma (`User`/`Role`, `pemilikId`, `signature`/`keyId`, field AEAD), integrasi nyata Ed25519 + rotasi kunci & AES-256-GCM fail-closed, guard RBAC & anti-IDOR di seluruh Server Actions & `/api/v1/*`, perbaiki broken redirect `/katalog` -> notifikasi sukses.
3. **Fase 3 (UI A11y, API v0.3, Eksternal API, & Vitest — P1):** Perbaiki `aria-describedby` & banner sukses di semua form, selaraskan `/qc`, lengkapi endpoint `POST /api/v1/.../quality-checks` + `openapi.yaml`, integrasikan layanan eksternal (misal Open-Meteo), dan jalankan test suite Vitest menyeluruh.
4. **Fase 4 (Dokumentasi Kripto, Siber, & Finalisasi — P1/P2):** Susun `KEPUTUSAN.md`, perbarui `README.md`, konsolidasikan & mutakhirkan `security/{dfd,asset-inventory,threat-model,risk-register,access-tests}.md`, buat `docs/keamanan.md`, `docs/keterlacakan.md`, dan catat ke `AI_LOG.md`.
