# Dokumen Teknis Modul 11 — Pengamanan Aplikasi Web (OWASP Top 10:2025)

Nama/NIM : Adrenalin Syahrobby / 105224030
Repositori : https://github.com/Sennn306/tubestaniku
Branch : `praktikum/modul-11`

## 1. Pernyataan Batas Etis dan Lingkungan Uji

- **Batas etis & lingkup uji:** Seluruh simulasi kerentanan (penonaktifan sementara cek kepemilikan, raw SQL, render HTML mentah, dan percobaan _brute-force_) **hanya** dijalankan terhadap instans lokal milik sendiri (`http://localhost:3000`) dan basis data PostgreSQL lokal. Tidak ada pengujian yang diarahkan ke layanan publik maupun milik pihak ketiga. Seluruh artefak sementara disimpan di `.lab/` (terabaikan Git), tanpa menuliskan password, token, cookie, atau kunci privat di repositori.
- **Lingkungan runtime:**
  - Node.js: `v24.18.0`
  - Next.js: `16.4.2` (App Router, Turbopack)
  - `@prisma/client`: `7.10.1` (PostgreSQL + `@prisma/adapter-pg`)
- **Akun uji sintetis (data non-pribadi):**
  - `ani@contoh.test` (id `7`, peran `PETANI`, pemilik `BatchPanen` id `7` `Cabai_Merah` `180 kg` dan id `8` `Tomat` `320.5 kg` — keduanya bertanda tangan **Ed25519** dan payout terenkripsi **AES-256-GCM**)
  - `budi@contoh.test` (id `8`, peran `PETANI`, penguji akses lintas pemilik / IDOR)
  - Akun RBAC bawaan di basis data tetap utuh: `petani@uji.local` (`PETANI`), `qc@uji.local` (`QC`), dan `admin@uji.local` (`ADMIN`)
- **Adaptasi arsitektur terhadap panduan Modul 11:**
  - Proyek ini menggunakan **autentikasi kustom berbasis `scrypt`** ([`src/lib/password.ts`](../../src/lib/password.ts)) dan sesi basis data cookie `httpOnly` ([`src/lib/sesi.ts`](../../src/lib/sesi.ts)) — **tidak** menginstal ulang `better-auth`.
  - Skema otorisasi mempertahankan **RBAC 3 peran** (`PETANI`, `QC`, `ADMIN`) di [`src/lib/rbac.ts`](../../src/lib/rbac.ts) dan `prisma/schema.prisma`.

## 2. Matriks Akses dan Uji Akses Tidak Sah (A01)

| Aksi / Endpoint                                |   Tamu (Tanpa Sesi)   |        `PETANI` (Pemilik)         | `PETANI` (Bukan Pemilik) |           `QC`            |              `ADMIN`              |
| :--------------------------------------------- | :-------------------: | :-------------------------------: | :----------------------: | :-----------------------: | :-------------------------------: |
| `GET /api/v1/batch-panen` & `/batch/[id]`      |  200 (tanpa payout)   |    200 (payout milik sendiri)     |    200 (tanpa payout)    | 200 (payout sesuai tugas) |            200 (penuh)            |
| `POST /api/v1/batch-panen`                     |      Tolak (401)      |            Boleh (201)            |  Boleh (201, miliknya)   |        Tolak (403)        |            Boleh (201)            |
| `PATCH /api/v1/batch-panen/[id]`               | **Tolak (401)** + log | **Boleh (200)** + re-sign Ed25519 |  **Tolak (404)** + log   |   **Tolak (403)** + log   | **Boleh (200)** + re-sign Ed25519 |
| `DELETE /api/v1/batch-panen/[id]`              |      Tolak (401)      |   Boleh (204 / 409 jika ber-QC)   |       Tolak (403)        |        Tolak (403)        |   Boleh (204 / 409 jika ber-QC)   |
| `POST /api/v1/batch-panen/[id]/quality-checks` |      Tolak (401)      |            Tolak (403)            |       Tolak (403)        |        Boleh (201)        |            Boleh (201)            |

- **Perbandingan sebelum vs sesudah pada `PATCH /api/v1/batch-panen/[id]`:**
  - **Sebelum (simulasi rentan `// LAB, RENTAN: login diperiksa, kepemilikan tidak`):** akun `budi@contoh.test` (`PETANI`) dapat memodifikasi `weightKg` pada batch milik `ani@contoh.test` (`id: 7`) → **HTTP 200 OK** (bukti lokal: `docs/bukti/a01-sebelum.txt`). Setelah reproduksi, data batch Ani dan tanda tangan Ed25519/AEAD dipulihkan lewat skrip lokal `.lab/seed-modul-11.ts`.
  - **Sesudah (mitigasi aktif di [`src/app/api/v1/batch-panen/[id]/route.ts`](../../src/app/api/v1/batch-panen/%5Bid%5D/route.ts)):**
    - Tanpa sesi → **401 Unauthorized** + `catatKejadian("akses_ditolak", { alasan: "tanpa_sesi", status: 401 })`.
    - Peran salah (`QC`) via `bolehTambahBatch(sesi.role)` → **403 Forbidden** + `catatKejadian("akses_ditolak", { alasan: "peran_tidak_berwenang", status: 403 })`.
    - Body tidak valid/kosong → **422 Unprocessable Content** (`skemaBatchPanenPatch`); ID bukan bilangan bulat positif → **400 Bad Request**.
    - `PETANI` bukan pemilik via `bolehMutasiBatch(sesi, existing.pemilikId)` → **404 Not Found** dengan pesan identik `"Batch panen dengan ID X tidak ditemukan."` (mencegah _ID enumeration_) + `catatKejadian("akses_ditolak", { alasan: "bukan_pemilik", status: 404 })` (bukti lokal: `docs/bukti/a01-sesudah.txt`).
    - Pemilik sah (`ani@contoh.test`) & `ADMIN` → **200 OK** dengan penandatanganan ulang **Ed25519**.
- **Pengujian otomatis:** [`test/api-idor.test.ts`](../../test/api-idor.test.ts) (**7/7 PASS**) dan [`test/api-v1.test.ts`](../../test/api-v1.test.ts) (Endpoint 3 disinkronkan ke **404**; **5/5 PASS**). Tidak ada komentar `// LAB` tersisa di `src/`.

## 3. Analisis dan Mitigasi Injection (A05)

### A. SQL Injection — `GET /api/v1/batch-panen?q=`

- **Kondisi sebelum (simulasi rentan sementara):** Penggabungan string langsung `prisma.$queryRawUnsafe` dengan `'${q}'` pada klausa `ILIKE '%...%'` menyebabkan payload `%27%20OR%201%3D1%20--%20` (`' OR 1=1 -- `) selalu bernilai `TRUE` dan membocorkan seluruh isi tabel `BatchPanen` (bukti lokal: `docs/bukti/a05-sql-sebelum.txt`).
- **Mitigasi sesudah:**
  - [`src/lib/skema-api.ts`](../../src/lib/skema-api.ts): menambahkan `q` opsional (`.trim().max(100)`, spasi kosong dinormalisasi ke `undefined`) dengan batas `batas` tetap `max(50)`.
  - [`src/app/api/v1/batch-panen/route.ts`](../../src/app/api/v1/batch-panen/route.ts): menggunakan query builder Prisma terparameter `farmerName: { contains: q, mode: "insensitive" }` dan `serialisasiBatch(item)`.
  - [`docs/api/openapi.yaml`](../api/openapi.yaml): parameter query `q` didokumentasikan.
  - Hasil uji payload `' OR 1=1 -- ` → **HTTP 200 OK** dengan `data: []` dan `meta.total: 0` (bukti lokal: `docs/bukti/a05-sql-sesudah.txt`).
- **Verifikasi otomatis:** [`test/api-a05.test.ts`](../../test/api-a05.test.ts) (**5/5 PASS**) dan `git grep -n -E "dangerouslySetInnerHTML|queryRawUnsafe|executeRawUnsafe" -- src prisma test` → **0 temuan**.

### B. Stored XSS — Halaman Detail `/batch/[id]` (`qc.notes`)

- **Analisis & mitigasi:** Halaman [`src/app/batch/[id]/page.tsx`](../../src/app/batch/%5Bid%5D/page.tsx), [`src/app/page.tsx`](../../src/app/page.tsx), dan [`src/components/ProductCard.tsx`](../../src/components/ProductCard.tsx) **tidak** menggunakan `dangerouslySetInnerHTML`. Catatan mutu dirender sebagai teks JSX biasa dengan kelas `whitespace-pre-line` (`<p className="mt-2 whitespace-pre-line text-sm text-slate-700">{qc.notes}</p>`) sehingga React otomatis melakukan _HTML escaping_.
- **Payload uji lokal:** `<img src=x onerror="alert('XSS ' + document.domain)">` (54 karakter, lolos validasi Zod `qc.notes` 5–500 karakter).
- **Placeholder bukti tangkapan layar:**
  - _Sebelum (simulasi sementara `dangerouslySetInnerHTML` → dialog `alert` muncul):_ `docs/bukti/a05-xss-sebelum.png` _(diisi dari browser lokal)_
  - _Sesudah (render JSX `whitespace-pre-line` → teks mentah tanpa eksekusi skrip):_ `docs/bukti/a05-xss-sesudah.png` _(diisi dari browser lokal)_

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

- **Hardening HTTP Header & CSP (A02):**
  - Konfigurasi dipasang di [`next.config.ts`](../../next.config.ts) (`output: "standalone"` dan opsi lain dipertahankan):
    - `poweredByHeader: false` (menghilangkan `X-Powered-By: Next.js`).
    - `Content-Security-Policy`: `default-src 'self'`, `script-src 'self' 'unsafe-inline'` (direktif `'unsafe-eval'` **hanya** aktif saat `process.env.NODE_ENV === "development"` karena dibutuhkan _Fast Refresh_ / _eval source map_ di Next.js dev server dan nonaktif pada build produksi), `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.
    - `X-Content-Type-Options: nosniff`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
    - `X-Frame-Options: DENY`
  - Skrip pemeriksa otomatis: [`scripts/cek-header.mjs`](../../scripts/cek-header.mjs) (`exit 0` bila semua lulus, `exit 1` bila ada yang gagal).
  - Bukti lokal: `docs/bukti/a02-sebelum.txt` _(exit 1 sebelum hardening)_ dan `docs/bukti/a02-sesudah.txt` _(exit 0 sesudah hardening)_.
- **Audit Secrets (A02):**
  - `git ls-files "*.env*" ".env*"` → **hanya `.env.example`** yang terlacak Git (`.env` dan `.env.local` tidak terlacak).
  - `git grep -n "NEXT_PUBLIC_"` → **0 temuan** (tidak ada rahasia yang diekspos ke bundle klien).
- **Rantai Pasok (A03):**
  - Versi framework terpasang: `npm ls next` → `next@16.4.2`.
  - Instalasi image Docker menggunakan `npm ci` tanpa membawa `npm`/`npx`/`corepack`/`yarn` ke stage `runner`; SBOM CycloneDX tersedia di [`security/sbom.cdx.json`](../../security/sbom.cdx.json) dan scan Trivy pasca-hardening mencatat **0 CRITICAL** ([`security/image-scan-after.txt`](../../security/image-scan-after.txt)).
  - Bukti audit registry dijalankan pengguna di `cmd` lokal (karena kebijakan proxy sandbox): `docs/bukti/a03-sebelum.txt` (`npm audit --omit=dev --audit-level=high`) dan `docs/bukti/a03-sesudah.txt` (`npm audit`, `npm audit signatures`, `npm ls next`).

## 5. Autentikasi dan Log (A07, A09)

- **Rate Limiting Login (A07):**
  - Modul [`src/lib/rate-limit.ts`](../../src/lib/rate-limit.ts) menerapkan algoritma _fixed-window_ in-memory dengan batas **5 percobaan gagal per 60 detik** (`MAKS_PERCOBAAN_LOGIN = 5`, `JENDELA_RATE_LIMIT_MS = 60_000`) dan fungsi `periksaRateLimit`, `catatKegagalanRateLimit`, serta `resetRateLimit`.
  - **Alasan memilih kunci komposit `ip:email` dibanding _dual-key_ (`email` terpisah + `ip` terpisah):** Kunci komposit mencegah satu pengguna nakal pada jaringan NAT/Wi-Fi kampus mengunci akun pengguna lain (_account lockout DoS_) namun tetap menahan serangan _brute-force_ dari satu IP terhadap satu akun pada arsitektur _single-instance_.
  - Integrasi pada [`src/app/masuk/actions.ts`](../../src/app/masuk/actions.ts): pengecekan dilakukan **sebelum** query `prisma.user.findUnique` dan komputasi `scrypt` (mengurangi beban CPU DoS). Percobaan ke-6 dst. mengembalikan pesan seragam _"Terlalu banyak percobaan masuk. Coba lagi dalam N detik."_ (baik email terdaftar maupun tidak — mencegah _user enumeration_). Login berhasil memanggil `resetRateLimit(kunciLimit)`.
  - Bukti lokal: `docs/bukti/a07-sebelum.txt`, `docs/bukti/a07-sesudah.txt`, serta [`test/rate-limit.test.ts`](../../test/rate-limit.test.ts) (**6/6 PASS**).
- **Logging Peristiwa Keamanan (A09):**
  - Modul [`src/lib/log-keamanan.ts`](../../src/lib/log-keamanan.ts) (`catatKejadian`, alias `catatLogKeamanan`) menulis log **JSON satu baris** ber-timestamp ISO 8601 (`jenis: "login_gagal" | "akses_ditolak"`) dan menyamarkan email melalui `samarkanEmail`.
  - Contoh baris log JSON aktual (hasil _smoke test_ `.lab/uji-a07-a09.ts --mode=a09`, direkam ke `docs/bukti/a09-sesudah.txt`):
    ```json
    {"waktu":"2026-12-22T07:39:34.148Z","jenis":"login_gagal","data":{"email":"a***@contoh.test","rute":"/masuk","alasan":"kredensial_tidak_valid"}}
    {"waktu":"2026-12-22T07:39:34.158Z","jenis":"login_gagal","data":{"email":"a***@contoh.test","rute":"/masuk","alasan":"terlalu_banyak_percobaan","retryAfterDetik":60}}
    {"waktu":"2026-12-22T07:39:34.159Z","jenis":"akses_ditolak","data":{"rute":"/api/v1/batch-panen/7","metode":"PATCH","status":404,"alasan":"bukan_pemilik","userId":8,"role":"PETANI","email":"b***@contoh.test","batchId":7}}
    ```
  - **Data yang sengaja TIDAK pernah dicatat (dibuang secara rekursif oleh sanitizer defensif):** `password`, `kataSandi`, `passwordHash`, `sandi`, `passphrase`, `token`, `cookie`, `set-cookie`, `authorization`, `secret`, `sessionId`, `sesi`, `privateKey`, `encryption_key`, `apiKey`, _stack trace_ / pesan internal `Error`, serta alamat email mentah.
  - Pengujian otomatis: [`test/log-keamanan.test.ts`](../../test/log-keamanan.test.ts) (**6/6 PASS**).

## 6. Ringkasan Risiko

Pemetaan lengkap **9 kategori OWASP Top 10:2025** dan tabel uji negatif dipelihara di [`docs/keamanan.md`](../keamanan.md).

- **Risiko yang ditutup pada Modul 11:**
  - **`RR-01` (A07:2025)** — Rate limiting login _fixed-window_ 5/60s aktif sebelum query DB/`scrypt` → **Termitigasi**.
  - **`RR-02` (A09:2025)** — Logging keamanan JSON satu baris dengan _redaction_ defensif & `samarkanEmail` → **Termitigasi**.
  - **`RR-03` (A02:2025)** — Header keamanan HTTP, CSP, dan `poweredByHeader: false` terpasang di `next.config.ts` → **Termitigasi**.
- **Risiko sisa yang belum ditutup sepenuhnya:**
  1. Store rate-limit masih _in-memory_ (tereset saat server restart dan tidak terbagi pada deployment multi-replika) serta revokasi semua sesi saat ganti kata sandi belum ada.
  2. Kebijakan CSP statis masih memakai `'unsafe-inline'` (belum memakai _nonce_ per permintaan).
  3. Header **HSTS** belum diaktifkan pada server dev HTTP dan dijadwalkan pada fase deployment HTTPS.
  4. Log keamanan masih dikirim ke `stdout/stderr` lokal dan belum diteruskan ke SIEM / sistem alerting terpusat (target milestone `sec-0.3`).
  5. Kunci AES-256-GCM / Ed25519 masih dikelola melalui variabel lingkungan server (belum KMS/HSM) (`RR-04`) dan temuan dependensi HIGH/MEDIUM non-CRITICAL tetap dipantau berkala (`RR-06`).

## 7. Catatan Pemanfaatan AI

- **Alat:** Antigravity (asisten AI coding berbasis agen dengan mode advisor/konfirmasi).
- **Perintah utama:**
  - Persiapan Modul 11: `docs/bukti/.gitkeep`, `src/lib/log-keamanan.ts`, `test/log-keamanan.test.ts`, dan skrip seed lokal terabaikan Git (`.lab/seed-modul-11.ts`).
  - Bagian 1 (A01): ekspor `catatKejadian`, penguatan anti-IDOR `404` & RBAC `403` pada `PATCH /api/v1/batch-panen/[id]`, sinkronisasi `test/api-v1.test.ts`, serta pembuatan `test/api-idor.test.ts`.
  - Bagian 2 (A05): parameter pencarian terparameter `?q=` di `skema-api.ts` & `GET /api/v1/batch-panen`, pembaruan `openapi.yaml`, `whitespace-pre-line` pada `qc.notes`, dan pembuatan `test/api-a05.test.ts`.
  - Bagian 3 (A02 & A03): pembuatan `scripts/cek-header.mjs`, penambahan `poweredByHeader: false` + header keamanan/CSP di `next.config.ts`, serta audit `.env.example` / `NEXT_PUBLIC_`.
  - Bagian 4 (A07 & A09): pembuatan `src/lib/rate-limit.ts`, integrasi ke `src/app/masuk/actions.ts`, pembuatan `test/rate-limit.test.ts`, dan skrip lokal `.lab/uji-a07-a09.ts`.
  - Bagian 5: pembaruan `docs/keamanan.md` dan penyusunan dokumen teknis `docs/praktikum/modul-11.md`.
- **Verifikasi spesifik yang dijalankan:**
  - `npx tsc --noEmit` → **PASS** (0 galat tipe).
  - `npm run lint` (`eslint .`) → **PASS** (0 error, 0 warning).
  - `npx vitest run` → **PASS** (**9 file pengujian, 49/49 tes lulus**).
  - `git grep -n -E "dangerouslySetInnerHTML|queryRawUnsafe|executeRawUnsafe" -- src prisma test` → **0 temuan**.
  - Pemeriksaan komentar `// LAB` di `src/` → **0 temuan**.
  - Uji HTTP lokal (`curl.exe --noproxy "*"` untuk `a01-*.txt` & `a05-sql-*.txt`, `node scripts/cek-header.mjs` untuk `a02-*.txt`, `npm audit` untuk `a03-*.txt`, `npx tsx .lab/uji-a07-a09.ts` untuk `a07-*.txt` & `a09-sesudah.txt`, serta screenshot Stored XSS di browser lokal) diverifikasi langsung oleh mahasiswa pada lingkungan Windows lokal karena blokir proxy/registry sandbox.
