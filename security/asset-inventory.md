# Asset Inventory — TaniKu Platform (Arsitektur Aktual)

Dokumen ini mencatat aset perangkat lunak, infrastruktur, dan data TaniKu beserta klasifikasi CIA dan proteksinya. Disinkronkan dengan `dfd.md`, `threat-model.md`, dan `risk-register.md`. Semua contoh data bersifat sintetis (`@uji.local`).

## 1. Perangkat Lunak & Komponen Sistem

| ID | Komponen | Deskripsi & Teknologi | Lokasi / Paparan |
| :-- | :-- | :-- | :-- |
| **COMP-01** | Aplikasi Web | Next.js 16 (App Router, React 19, Tailwind v4, TypeScript 5) | Publik (melalui port aplikasi) |
| **COMP-02** | Server Actions | Mutasi batch & QC (`src/app/batch/actions.ts`, `src/app/katalog/ulasan-actions.ts`), login (`src/app/masuk/actions.ts`) | Server |
| **COMP-03** | REST API `/api/v1/*` | `batch-panen`, `batch-panen/[id]`, `batch-panen/[id]/quality-checks`, `quality-checks`; galat RFC 9457; OpenAPI di `docs/api/openapi.yaml` | Publik (baca) / Terautentikasi (mutasi) |
| **COMP-04** | Modul Otorisasi | `src/lib/rbac.ts` (PETANI/QC/ADMIN, anti-IDOR `pemilikId`), `src/proxy.ts` | Server |
| **COMP-05** | Modul Kriptografi | `src/lib/batchSigner.ts` (Ed25519), `src/lib/aeadCipher.ts` (AES-256-GCM), `src/lib/password.ts` (scrypt) — `server-only` | Server |
| **COMP-06** | Manajemen Sesi | `src/lib/sesi.ts` + tabel `Session` (token 256-bit, 8 jam) | Server |
| **COMP-07** | Basis Data | PostgreSQL 16 + Prisma ORM 7 (`@prisma/adapter-pg`) | Jaringan Docker internal saja |
| **COMP-08** | Klien Layanan Cuaca | `src/lib/cuaca-microhub.ts` → Open-Meteo (HTTPS, timeout 4 detik, fallback) | Keluar (egress) |
| **COMP-09** | Container Aplikasi | `Dockerfile` multi-stage, runner non-root UID 1001, `read_only`, `cap_drop: ALL`, `no-new-privileges`, tanpa `npm`/`corepack` | Host Docker |
| **COMP-10** | Host VM | Debian, SSH hanya kunci (`security/config/00-hardening.conf`), Lynis 76 | Jaringan |
| **COMP-11** | Rantai Pasok Perangkat Lunak | `package-lock.json`, SBOM `security/sbom.cdx.json`, pemindaian Trivy (`security/image-scan-after.txt`, 0 CRITICAL) | Build/CI |

## 2. Aset Data

| ID | Aset | Deskripsi | Klasifikasi (C / I / A) | Proteksi |
| :-- | :-- | :-- | :-: | :-- |
| **DATA-01** | Kunci privat Ed25519 | `ED25519_PRIVATE_KEY_PEM` | **Rahasia** (C Tinggi / I Kritis / A Sedang) | Env server-only, tidak di repo, dukungan rotasi & pencabutan `keyId` |
| **DATA-02** | Tanda tangan batch | `BatchPanen.signature` (Base64) + `keyId` | Publik / **Integrity-Critical** | Ed25519 atas payload kanonik; verifikasi di UI & API |
| **DATA-03** | Data batch panen | `farmerName`, `commodityName`, `weightKg`, `grade`, `isOrganic`, `pemilikId` | Publik-terverifikasi (I Tinggi) | Zod, RBAC, anti-IDOR, tanda tangan Ed25519 |
| **DATA-04** | Payout petani (PII) | `encryptedFarmerPayout` (kontak/rekening simulasi) | **Rahasia** (C Tinggi / I Tinggi) | AES-256-GCM, IV 12 B, tag 16 B, AAD `batch:<id>:owner:<pemilikId>`, dekripsi hanya ADMIN/QC/PETANI-pemilik |
| **DATA-05** | Kunci enkripsi AES | `ENCRYPTION_KEY` (32 B hex) | **Rahasia** | Env server-only; compose gagal jika kosong (`:?`) |
| **DATA-06** | Kredensial pengguna | `User.passwordHash` (`scrypt$salt$hash`), `email`, `role` | **Rahasia** (hash) / Internal | scrypt N=2¹⁴, salt per pengguna, `timingSafeEqual` |
| **DATA-07** | Sesi | `Session.id` (token 256-bit) + cookie `sesi` | **Rahasia** (C Tinggi) | CSPRNG, HttpOnly, SameSite=Lax, Secure (prod), kedaluwarsa 8 jam |
| **DATA-08** | Catatan inspeksi mutu | `QualityCheck` (`inspectorName`, `score`, `notes`) | Publik-terverifikasi (I Tinggi) | RBAC QC/ADMIN, unik `(batchId, inspectorName)`, `onDelete: Restrict` |
| **DATA-09** | Konfigurasi koneksi DB | `DATABASE_URL`, kredensial Postgres | **Rahasia** | Env server-only, compose gagal jika kosong, DB tidak dipublikasikan |
| **DATA-10** | Daftar kunci publik & pencabutan | `ED25519_PUBLIC_KEYS_JSON`, `ED25519_REVOKED_KEY_IDS` | Publik (I Tinggi) | Dikelola operator; perubahan = rotasi/pencabutan |
| **DATA-11** | Artefak keamanan | SBOM, hasil Trivy/Lynis, log hardening | Internal | Di repo (tanpa rahasia) |
| **DATA-12** | Data cuaca eksternal | Suhu & kelembapan Open-Meteo | Publik (I Sedang) | Validasi skema Zod, timeout, fallback |

## 3. Perubahan dari Versi Sebelumnya

- `COMP-04 Client LocalStorage` / `DATA-04 Log Lokal Browser` **dihapus** (penyimpanan kini PostgreSQL).
- Kunci Ed25519 tidak lagi _ephemeral_ di memori; berasal dari env dengan `keyId` tersimpan di DB.
- Ditambahkan aset baru: payout terenkripsi, sesi di DB, peran RBAC, klien layanan eksternal, rantai pasok (SBOM/Trivy).
