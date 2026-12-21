# EVALUASI.md — Laporan Evaluasi Terpadu TubesTaniKu

- **Branch Evaluasi:** `refactor/clean-setup`
- **Cakupan:** Evaluasi kepatuhan teknis untuk tiga mata kuliah (**PAW**, **Kriptografi**, dan **Keamanan Komputasi Siber / KKS**) berdasarkan implementasi aktual setelah Fase 1–4.
- **Sumber Bukti Utama:** [`KEPUTUSAN.md`](KEPUTUSAN.md), [`docs/kebutuhan.md`](docs/kebutuhan.md), [`docs/keterlacakan.md`](docs/keterlacakan.md), [`docs/keamanan.md`](docs/keamanan.md), [`security/`](security/), dan hasil uji otomatis `npm test` (Vitest).

---

## 1. Ringkasan Eksekutif

Seluruh temuan kritis (**P0**) dan prioritas tinggi (**P1**) yang dicatat pada [`docs/audit-report.md`](docs/audit-report.md) telah diselesaikan di branch `refactor/clean-setup`:

| Dimensi Evaluasi | Hasil Aktual | Status terhadap Target KPI |
| :--- | :--- | :---: |
| **Pengujian Otomatis (Vitest)** | **5 file, 25/25 tes PASS** (termasuk 6 endpoint `/api/v1/*`, 18 unit test kripto, 2 tes Open-Meteo) | **Melampaui** (Kripto ≥ 8 tes / ≥ 3 negatif; PAW ≥ 5 endpoint) |
| **Kriptografi Terapan** | Ed25519 (sign/verify/rotasi `keyId`/revokasi), AES-256-GCM (AAD kontekstual, fail-closed), `scrypt`, sesi CSPRNG 256-bit, `KEPUTUSAN.md` lengkap | **Terpenuhi** (seluruh primitif Node.js `crypto`, *zero secrets*) |
| **Keamanan Aplikasi (OWASP & RBAC)** | 8 kategori **OWASP Top 10:2025** terpetakan (`docs/keamanan.md`), RBAC 3 peran (`PETANI`/`QC`/`ADMIN`) + anti-IDOR, **10 positif : 10 negatif** di `security/access-tests.md` | **Terpenuhi** (semua akses tidak sah tertolak 100%) |
| **Hardening OS & Container** | Lynis 62 → **76**, SSH key-only, non-root UID 1001, `CapEff: 0000000000000000`, `read_only: true`, port 5432 tertutup, Trivy **0 CRITICAL**, SBOM CycloneDX | **Terpenuhi** (Lynis ≥ 70, Trivy 0 CRITICAL) |
| **Kebutuhan & Aksesibilitas Web** | **17/17 (100%)** FR/NFR terpenuhi, form `aria-invalid`/`aria-describedby` kondisional + banner sukses/galat, integrasi Open-Meteo (`Suspense` + fallback), OpenAPI 3.1 + RFC 9457 | **Terpenuhi** (≥ 80% FR/NFR) |

---

## 2. Evaluasi Kriptografi (KPI Kriptografi `v0.1`–`v1.0`)

1. **Integrasi Nyata pada Alur Bisnis:**
   - **Ed25519** ([`src/lib/batchSigner.ts`](src/lib/batchSigner.ts)) terhubung penuh ke pembuatan (`simpanBatchPanen`, `POST /api/v1/batch-panen`), pembaruan (`PATCH`), seeding (`prisma/seed.ts`), serta verifikasi di `/batch/[id]`, `/qc`, dan REST API (`signatureVerified`).
   - **AES-256-GCM** ([`src/lib/aeadCipher.ts`](src/lib/aeadCipher.ts)) melindungi data sensitif `encryptedFarmerPayout` dengan IV 12 B acak CSPRNG, Tag 16 B, dan AAD `batch:<batchId>:owner:<pemilikId>` yang selalu dihitung ulang di server. Ciphertext tidak pernah dibuka untuk publik maupun `PETANI` non-pemilik.
   - **`scrypt`** ([`src/lib/password.ts`](src/lib/password.ts)) melindungi kata sandi pengguna (`N=16384`, `r=8`, `p=1`, `keyLen=64`, salt 16 B CSPRNG, `timingSafeEqual`).
2. **Manajemen Kunci & *Fail-Closed*:**
   - Kunci berada di environment variable server (tanpa fallback default di `docker-compose.yml`), dilindungi `import "server-only"`, dan `.env.example` hanya berisi placeholder serta akun sintetis `@uji.local`.
   - Rotasi dan pencabutan kunci Ed25519 (`keyId`, `ED25519_PUBLIC_KEYS_JSON`, `ED25519_REVOKED_KEY_IDS`) telah diimplementasikan dan diuji otomatis.
   - Seluruh kegagalan validasi kunci/tag/AAD bersifat **fail-closed**.
3. **Hasil Pengujian Otomatis Kriptografi (18 Tes Unit + Integrasi API):**
   - `test/batchSigner.test.ts`: **7/7 PASS** (1 positif, 6 negatif termasuk rotasi, revokasi, dan kunci privat hilang).
   - `test/aeadCipher.test.ts`: **7/7 PASS** (1 positif, 6 negatif termasuk manipulasi ciphertext, tag, kunci, AAD, konteks, dan `ENCRYPTION_KEY` invalid).
   - `test/password.test.ts`: **4/4 PASS** (2 positif, 2 negatif).
   - `test/api-v1.test.ts`: memverifikasi bahwa `encryptedFarmerPayout` di DB tidak mengandung plaintext, re-signing saat `PATCH` tetap valid, dan `PETANI` lain tidak menerima hasil dekripsi.

---

## 3. Evaluasi Keamanan Aplikasi & Infrastruktur (KPI KKS & PAW Bagian B)

1. **Konsolidasi Artefak Keamanan:**
   - Seluruh artefak threat modeling kini terpusat di folder `security/` (`asset-inventory.md`, `dfd.md`, `threat-model.md`, `risk-register.md`, `access-tests.md`, `hardening-notes.md`, `sbom.cdx.json`, `image-scan-*.txt`, `lynis-*.txt`, `config/00-hardening.conf`), tidak lagi terpecah dengan `docs/sec/`.
   - DFD diperbarui agar akurat mencerminkan PostgreSQL, REST API `/api/v1/*`, Ed25519, AES-256-GCM, `scrypt` RBAC, dan Open-Meteo (bukan `localStorage` `v0.1`).
2. **RBAC 3 Peran & Anti-IDOR:**
   - Model `User` (`PETANI`, `QC`, `ADMIN`) dan `Session` tersimpan di PostgreSQL; seluruh endpoint `/api/v1/*`, Server Actions, `/qc/layout.tsx`, dan `/katalog/tambah/page.tsx` menegakkan otorisasi di server.
   - Uji akses pada [`security/access-tests.md`](security/access-tests.md) seimbang **10 Uji Positif vs 10 Uji Negatif** dengan tingkat penolakan akses tidak sah **100%**.
3. **Hardening Container & OS Host:**
   - Indeks **Lynis** naik dari 62 menjadi **76** (+14 poin, melampaui ambang ≥ 70).
   - Penghapusan `npm`, `npx`, `corepack`, dan `yarn` dari stage `runner` di `Dockerfile` menurunkan temuan Trivy **`CRITICAL`** menjadi **0** (`security/image-scan-after.txt`).
   - Container berjalan sebagai user non-root `UID 1001`, `CapEff: 0000000000000000`, `read_only: true`, dan port database `5432` tidak diekspos.

---

## 4. Evaluasi Kualitas Aplikasi Web (KPI PAW)

- **Aksesibilitas & UX Formulir:** `FormBatchPanen.tsx`, `FormQualityCheck.tsx`, dan `FormMasuk.tsx` telah memakai `aria-invalid` dan `aria-describedby` kondisional, retensi nilai input saat validasi gagal, serta pembedaan banner sukses (`role="status"`) vs galat (`role="alert"`).
- **Perbaikan Alur Utama:** Broken redirect `/katalog` (404) telah diganti ke `/batch/[id]?status=created` dan `/?status=deleted`; portal `/qc` kini terhubung penuh ke PostgreSQL & verifikasi Ed25519.
- **Kontrak API & Integrasi Layanan Eksternal:** 6 operasi REST API `/api/v1/*` terdokumentasi di `docs/api/openapi.yaml` (OpenAPI 3.1, RFC 9457, `securitySchemes`), dan layanan eksternal **Open-Meteo** terintegrasi di `/batch/[id]` dengan `<Suspense>` skeleton loading serta fallback HTTP `503`.
- **Kerapian Repositori:** Polusi indeks Git (`docs/.next/**`, `desktop.ini`), duplikat `00-hardening.con`, `docs/sec/risk-register.md`, dan `docs/praktikum/modul-07.md` telah dibersihkan; `batchSigner.ts` selaras di `src/lib/`; nama log diseragamkan menjadi `AI_LOG.md`.

---

## 5. Keterbatasan yang Diakui & Rencana Tindak Lanjut (Menuju `v1.0` & `sec-0.3`)

Untuk menjaga kejujuran evaluasi, komponen berikut **belum dikerjakan pada cakupan Fase 1–4** dan menjadi prioritas selanjutnya:

| Area | Keterbatasan / Kesenjangan Saat Ini | Prioritas Tindak Lanjut |
| :--- | :--- | :--- |
| **KKS — `sec-0.3` Bagian A** | Belum ada konfigurasi reverse proxy **TLS/HTTPS** (Nginx), bukti uji `nmap` eksternal & `gitleaks` riwayat penuh, serta uji pemulihan backup DB dengan catatan waktu (`RR-05`). | Tinggi (`sec-0.3`) |
| **KKS — `sec-0.3` Bagian B** | Belum ada *structured security event logging* terpusat, 3 skenario deteksi serangan, *playbook incident response* (RTO/RPO), serta pemetaan **MITRE ATT&CK** (`RR-02`). | Tinggi (`sec-0.3`) |
| **Aplikasi Web — Hardening** | Belum ada *rate-limiting* / lockout pada login & API (`RR-01`) dan header keamanan HTTP / **CSP** (`RR-03`). | Sedang |
| **Kriptografi — Rotasi AES** | Envelope ciphertext `v:1` belum menyertakan field `kid` sehingga rotasi `ENCRYPTION_KEY` masih manual/offline; kunci masih di env (bukan KMS/Vault, `RR-04`). | Sedang |
| **PAW — Final `v1.0`** | Belum tersedia workflow **GitHub Actions CI** (`lint`, `test`, `build`), deployment publik HTTPS, folder evaluasi 4 dimensi **`docs/evaluasi/`** (kuesioner **SUS Indonesia** & pengukuran ulang **Lighthouse CWV** pada halaman akhir), `ATTRIBUTION.md`, dan `LICENSE`. | Tinggi (`v1.0`) |
| **Pengujian** | `test/api-v1.test.ts` menguji Route Handlers dengan *mock store* terisolasi di memori; belum ada pengujian E2E otomatis (Playwright) terhadap database PostgreSQL live untuk alur UI login `/masuk` & Server Actions. | Sedang |
