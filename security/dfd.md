# Data Flow Diagram (DFD) — TaniKu Platform

Dokumen ini menggambarkan aliran data dan batas kepercayaan (_trust boundary_) pada arsitektur **aktual** TaniKu (setelah Fase 1–3): Next.js 16 (Server Actions + REST `/api/v1/*`), PostgreSQL via Prisma 7, RBAC 3 peran dengan sesi di basis data, Ed25519, AES-256-GCM, hash `scrypt`, dan layanan eksternal Open-Meteo. Versi `v0.1` (`localStorage`) **sudah tidak berlaku**: penyimpanan browser tidak lagi menjadi sumber data (`/qc` kini membaca/menulis PostgreSQL).

Data contoh yang dipakai pada aliran ini adalah data sintetis dari `prisma/seed.ts` / `prisma/data-awal.ts`: akun `petani@uji.local`, `qc@uji.local`, `admin@uji.local`, serta batch contoh (mis. Cabai Merah, Tomat, Beras Organik) beserta `farmerPayout` simulasi.

## 1. Daftar Elemen DFD

- **External Entities (Aktor/Sistem Luar):**
  - `EE-01`: Petani (`PETANI`) — mencatat & mengelola batch miliknya
  - `EE-02`: Agen QC (`QC`) — mencatat inspeksi mutu, melihat payout sesuai tugas
  - `EE-03`: Admin Micro-Hub (`ADMIN`) — akses penuh operasional
  - `EE-04`: Konsumen / Publik (tanpa sesi) — membaca katalog & status tanda tangan
  - `EE-05`: Open-Meteo API (layanan cuaca eksternal, publik tanpa API key)
- **Processes (Proses):**
  - `P-01`: Autentikasi & Sesi (`/masuk`, `src/app/masuk/actions.ts`, `src/lib/sesi.ts`, verifikasi `scrypt` `src/lib/password.ts`)
  - `P-02`: Gerbang Rute (`src/proxy.ts`: cek keberadaan cookie `sesi` untuk `/katalog/tambah`, `/batch/tambah`, `/qc`)
  - `P-03`: Server Actions Mutasi (`src/app/batch/actions.ts`, `src/app/katalog/ulasan-actions.ts`) — Zod + RBAC + anti-IDOR
  - `P-04`: REST API `/api/v1/*` (`batch-panen`, `batch-panen/[id]`, `…/quality-checks`, `quality-checks`) — Zod + RBAC + anti-IDOR + RFC 9457
  - `P-05`: Modul Otorisasi (`src/lib/rbac.ts`): `bolehTambahBatch`, `bolehMutasiBatch`, `bolehKelolaQualityCheck`, `bolehAksesDataSensitifBatch`
  - `P-06`: Layanan Kriptografi (`src/lib/batchSigner.ts` Ed25519; `src/lib/aeadCipher.ts` AES-256-GCM) — _server-only_
  - `P-07`: Renderer Katalog, Detail Batch & Portal QC (`src/app/page.tsx`, `/batch/[id]`, `/qc`) — verifikasi tanda tangan & dekripsi payout di server
  - `P-08`: Penyedia Info Cuaca Pascapanen (`src/lib/cuaca-microhub.ts`, timeout 4 detik + _fallback_)
- **Data Stores (Penyimpanan Data):**
  - `DS-01`: PostgreSQL 16 — tabel `User` (hash `scrypt`, `role`), `Session`, `BatchPanen` (`signature`, `keyId`, `encryptedFarmerPayout`, `pemilikId`), `QualityCheck`
  - `DS-02`: Penyimpan Rahasia — variabel lingkungan server (`ENCRYPTION_KEY`, `ED25519_*`, `DATABASE_URL`); tidak ada di repo/klien
- **Data Flows (Aliran Data):**

| ID | Dari → Ke | Data | Proteksi |
| :-- | :-- | :-- | :-- |
| `DF-01` | EE-01/02/03 → P-01 | Email + kata sandi (HTTPS di produksi) | Validasi Zod; pesan galat generik |
| `DF-02` | P-01 ↔ DS-01 | Hash `scrypt` pengguna; baris `Session` (token 256-bit) | slow hash + salt; token CSPRNG |
| `DF-03` | P-01 → EE (cookie) | Cookie `sesi` | HttpOnly, SameSite=Lax, Secure (prod), 8 jam |
| `DF-04` | EE-01/03 → P-03/P-04 | Form/JSON batch panen + `farmerPayout` | Zod; sesi; RBAC; anti-IDOR |
| `DF-05` | EE-02/03 → P-03/P-04 | Inspeksi mutu (`inspectorName`, `score`, `notes`) | Zod; hanya `QC`/`ADMIN` |
| `DF-06` | P-03/P-04 → P-05 | Sesi (`userId`, `role`) + `pemilikId` objek | Keputusan izinkan/tolak (401/403) |
| `DF-07` | P-03/P-04 → P-06 | Payload batch kanonik; plaintext payout + AAD | **Ed25519** & **AES-256-GCM** |
| `DF-08` | P-06 → DS-01 | `signature` (Base64), `keyId`, envelope `{v,iv,tag,ciphertext}` | Integritas + kerahasiaan |
| `DF-09` | DS-02 → P-06 | Kunci privat Ed25519, `ENCRYPTION_KEY` | Hanya proses server |
| `DF-10` | DS-01 → P-07 | Batch + signature + QC + envelope payout | Kueri Prisma (parameterized) |
| `DF-11` | P-07 → P-06 → P-07 | Verifikasi Ed25519; dekripsi payout (fail-closed) bila berhak | Tag/AAD/keyId divalidasi |
| `DF-12` | P-07 → EE-04/01/02/03 | Halaman katalog/detail; badge valid/tidak valid; payout hanya untuk yang berhak | Tanpa stack trace |
| `DF-13` | P-08 → EE-05 | Koordinat micro-hub (HTTPS GET) | Tanpa PII, tanpa kunci |
| `DF-14` | EE-05 → P-08 | Suhu/kelembapan (JSON) | Skema divalidasi; timeout; fallback saat gagal |
| `DF-15` | P-08 → P-07 | Rekomendasi penyimpanan pascapanen | Teks turunan, tanpa data pengguna |

## 2. Diagram DFD (Mermaid)

```mermaid
graph TD
    subgraph TB1 ["TB-1: Zona Tidak Tepercaya (Internet / Browser)"]
        EE04["EE-04 Konsumen / Publik"]
        EE01["EE-01 Petani"]
        EE02["EE-02 Agen QC"]
        EE03["EE-03 Admin"]
    end

    subgraph TB2 ["TB-2: Aplikasi TaniKu (Container Next.js, non-root, read-only)"]
        P02["P-02 Gerbang Rute (proxy.ts)"]
        P01["P-01 Auth & Sesi (scrypt)"]
        P03["P-03 Server Actions"]
        P04["P-04 REST API /api/v1/*"]
        P05["P-05 RBAC & Anti-IDOR"]
        P06["P-06 Kripto: Ed25519 + AES-256-GCM"]
        P07["P-07 Renderer Katalog / Detail / QC"]
        P08["P-08 Info Cuaca"]
        DS02[("DS-02 Rahasia (env server)")]
    end

    subgraph TB3 ["TB-3: Jaringan Internal Docker (taniku_net)"]
        DS01[("DS-01 PostgreSQL: User, Session, BatchPanen, QualityCheck")]
    end

    subgraph TB4 ["TB-4: Layanan Pihak Ketiga"]
        EE05["EE-05 Open-Meteo API"]
    end

    EE01 & EE02 & EE03 -->|"DF-01 kredensial"| P01
    P01 <-->|"DF-02 hash scrypt, Session"| DS01
    P01 -->|"DF-03 cookie sesi HttpOnly"| EE01
    EE01 & EE03 -->|"DF-04 batch + payout"| P02
    EE02 & EE03 -->|"DF-05 inspeksi mutu"| P02
    P02 --> P03
    P02 --> P04
    P03 & P04 -->|"DF-06 sesi + pemilikId"| P05
    P03 & P04 -->|"DF-07 payload / plaintext + AAD"| P06
    DS02 -->|"DF-09 kunci"| P06
    P06 -->|"DF-08 signature, keyId, ciphertext"| DS01
    DS01 -->|"DF-10 data batch"| P07
    P07 -->|"DF-11 verifikasi / dekripsi"| P06
    P07 -->|"DF-12 halaman"| EE04
    P07 -->|"DF-12 halaman + payout (berhak)"| EE01
    P07 --> EE02
    P07 --> EE03
    P08 -->|"DF-13 lat/lon (HTTPS)"| EE05
    EE05 -->|"DF-14 cuaca JSON"| P08
    P08 -->|"DF-15 rekomendasi"| P07

    style P06 fill:#0284c7,stroke:#0369a1,color:#fff
    style DS01 fill:#16a34a,stroke:#15803d,color:#fff
    style P05 fill:#f59e0b,stroke:#b45309,color:#000
```

## 3. Titik Penerapan Kontrol Keamanan pada Aliran

| Lintas batas | Ancaman utama | Kontrol |
| :-- | :-- | :-- |
| TB-1 → TB-2 (`DF-01`, `DF-04`, `DF-05`) | Spoofing, tampering, injeksi, DoS | Zod server-side (`skema.ts`, `skema-api.ts`), sesi DB, RBAC + anti-IDOR, galat RFC 9457 tanpa detail internal |
| TB-2 → TB-3 (`DF-08`, `DF-10`) | Tampering/pencurian data DB | Prisma (kueri terparameter), port 5432 tidak dipublikasikan, ciphertext AES-GCM + tanda tangan Ed25519 |
| TB-2 → TB-4 (`DF-13/14`) | SSRF/ketergantungan, data tak tepercaya | URL tetap (`api.open-meteo.com`), tanpa input pengguna di host, timeout 4 detik, validasi skema respons, _fallback_ |
| DS-02 → P-06 (`DF-09`) | Kebocoran kunci | Env server-only, `import "server-only"`, tanpa default di `docker-compose.yml` |

> [!NOTE]
> Keterbatasan yang diketahui: gerbang `proxy.ts` hanya memeriksa **keberadaan** cookie; keabsahan sesi & peran selalu diperiksa ulang di Server Action/Route/Layout (lapisan P-05). Belum ada _rate-limiting_ login maupun pencatatan peristiwa keamanan terstruktur (lihat `risk-register.md` bagian residual).
