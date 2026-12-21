# TaniKu — Hyper-Local Micro-Hub Platform (v0.2)

TaniKu adalah platform aplikasi web rantai pasok pertanian terintegrasi yang dirancang untuk memotong rantai distribusi panjang dari petani ke konsumen secara langsung (_direct-to-consumer_ & _direct-to-business_). Melalui jaringan **Micro-Hub Desa**, **Verifikasi Mutu (Quality Control)**, dan pencatatan persisten berbasis PostgreSQL serta verifikasi kriptografi, TaniKu memastikan kepastian harga adil bagi petani serta transparansi kualitas bahan pangan segar bagi konsumen.

Proyek ini dikembangkan secara terintegrasi untuk memenuhi milestone perkuliahan **Pengembangan Aplikasi Web**, **Kriptografi**, dan **Keamanan Komputasi & Siber** di Universitas Pertamina.

---

## 🚀 Perkembangan Produk (v0.1 → v0.2)

Pada versi rilis **v0.2 (Milestone 2)**, TaniKu melakukan migrasi besar dari simulasi data sementara (_in-memory mock data_) menuju arsitektur _server-side_ yang penuh dan persisten:

1. **Integrasi PostgreSQL & Prisma ORM 7**: Implementasi basis data relasional PostgreSQL menggunakan Prisma Client terbaru dengan adapter `@prisma/adapter-pg`.
2. **Pemodelan Entitas Relasional 1:N**: Penyusunan skema dua entitas utama yang saling berelasi, yaitu `BatchPanen` (entitas induk) dan `QualityCheck` (entitas anak) dengan aturan proteksi integritas `onDelete: Restrict`.
3. **Logika Server & Server Actions**: Pengalihan seluruh fungsi pengelolaan data (CRUD) ke Next.js Server Actions dengan penanganan transaksi atomik (`prisma.$transaction`).
4. **Validasi Sisi Server (Zod)**: Penerapan validasi skema Zod pada seluruh masukan formulir untuk menjamin keabsahan tipe data, rentang nilai, serta penanganan galat duplikasi unik PostgreSQL (`P2002`).
5. **Data Pengujian & Seeding**: Penyediaan skema migrasi dan skrip _seeding_ idempoten (`prisma/seed.ts`) untuk memuat data sintetis pengujian awal.

---

## 🎯 Konsep & Permasalahan Produk

- **Permasalahan:** Rantai pasok pertanian tradisional yang terfragmentasi dan didominasi tengkulak menyebabkan margin keuntungan petani sangat kecil, risiko pemalsuan grade mutu panen, serta tingginya lonjakan harga di tingkat konsumen akhir.
- **Sasaran Pengguna:**
  1. **Petani & Agen QC Desa:** Mencatat, memverifikasi, mengulas mutu, dan melakukan digitalisasi grade hasil panen di titik kumpul (Micro-Hub).
  2. **Konsumen / Pembeli Bisnis (D2C/D2B):** Membeli komoditas pertanian segar yang terverifikasi mutu dan dapat dilacak asal-usulnya.

---

## 🌟 Fitur Utama Milestone 2

1. **Katalog & Detail Batch Panen Persisten (`/katalog` & `/katalog/[id]`):** Tampilan etalase dan pelacakan batch panen yang dibaca langsung dari PostgreSQL via Prisma Client.
2. **Portal Pengelolaan Batch Panen (`/batch` & `/katalog/tambah`):** Formulir penambahan dan perbaruan data batch panen dengan validasi Zod _server-side_ dan penolakan duplikat nama petani & komoditas.
3. **Pencatatan Inspeksi Mutu (`QualityCheck`):** Agen QC dapat menambahkan catatan hasil uji mutu, skor (1–5), dan nama pemeriksa pada setiap entitas batch panen.
4. **Penghapusan Transaksional**: Fitur penghapusan batch panen yang mengeksekusi transaksi atomik untuk membersihkan seluruh riwayat `QualityCheck` terkait sebelum menghapus entitas `BatchPanen`.
5. **Verifikasi Kriptografi (Ed25519)**: Modul penandatanganan digital data batch panen untuk menjamin integritas data dari potensi manipulasi.

---

## 📊 Pemodelan Data & Skema Database

Skema basis data dirancang menggunakan Prisma ORM 7 dengan dua entitas utama:

- **`BatchPanen`**: Menyimpan data identitas petani (`farmerName`), komoditas (`commodityName`), berat (`weightKg`), grade mutu (`grade`), status organik (`isOrganic`), dan waktu pembuatan (`createdAt`).
- **`QualityCheck`**: Menyimpan riwayat inspeksi mutu yang terhubung ke `BatchPanen` via `batchId`, mencakup nama pemeriksa (`inspectorName`), skor (`score`), catatan (`notes`), dan waktu inspeksi (`checkedAt`).

---

## 🛠️ Teknologi yang Digunakan

- **Framework Web:** Next.js 15+ (React 19, TypeScript, App Router, Server Actions)
- **Autentikasi & Otorisasi:** Better Auth (`better-auth@1.7.30`)
- **Basis Data:** PostgreSQL
- **ORM & Database Client:** Prisma ORM 7 (`@prisma/client`, `@prisma/adapter-pg`, `@prisma/pg-worker`)
- **Validasi Data:** Zod
- **Styling & UI:** Tailwind CSS & Lucide Icons
- **Pengujian Unit, API & Kriptografi:** Vitest (Node.js `crypto` Ed25519, AES-256-GCM, scrypt, Route Handlers `/api/v1/*`)
- **Aksesibilitas & Kinerja:** Google Chrome Lighthouse

---

## ⚙️ Petunjuk Menjalankan Aplikasi

### 1. Prasyarat Sistem

- Node.js versi 18.x atau lebih baru
- PostgreSQL Server yang sedang aktif

### 2. Kloning & Instalasi Dependensi

```bash
git clone [https://github.com/Sennn306/tubestaniku.git](https://github.com/Sennn306/tubestaniku.git)
cd tubestaniku
npm install
```

---

## 🔐 Arsitektur Kriptografi

Seluruh primitif memakai Node.js `crypto` (OpenSSL) — **tidak ada algoritma buatan sendiri**. Alasan pemilihan, perbandingan alternatif, parameter, serta rotasi kunci ada di [`KEPUTUSAN.md`](KEPUTUSAN.md).

### 1. Kebutuhan Kriptografi (Data → Tujuan Keamanan → Prioritas)

| # | Data | Tujuan Keamanan | Mekanisme | Prioritas |
| :-: | :--- | :--- | :--- | :---: |
| 1 | Data `BatchPanen` (petani, komoditas, berat, grade, organik, pemilik) | **Integritas & keaslian** (anti pemalsuan grade/berat) | Tanda tangan **Ed25519** | **Tinggi** |
| 2 | Kontak/rekening payout petani (`encryptedFarmerPayout`) | **Kerahasiaan + integritas** (PII, anti pemindahan antar-batch) | **AES-256-GCM** + AAD `batch:<id>:owner:<pemilikId>` | **Tinggi** |
| 3 | Kata sandi pengguna | **Kerahasiaan** (tahan brute-force offline bila hash bocor) | **scrypt** + salt acak | **Tinggi** |
| 4 | Token sesi | **Keaslian sesi** (tak dapat ditebak) | 256-bit CSPRNG, cookie HttpOnly | Sedang |
| 5 | Kunci privat Ed25519 & `ENCRYPTION_KEY` | **Kerahasiaan kunci** | Env var server-only, tidak di repo | **Tinggi** |

### 2. Alur Masukan → Proses → Keluaran

**Tanda tangan Ed25519 (penulisan & verifikasi `BatchPanen`):**

```mermaid
flowchart LR
    A["Masukan: form / POST /api/v1/batch-panen<br/>(tervalidasi Zod + RBAC)"] --> B["Payload kanonik<br/>(urutan field tetap, JSON)"]
    B --> C["Ed25519 sign<br/>(kunci privat dari env, keyId aktif)"]
    C --> D[("PostgreSQL<br/>signature (Base64 64 B) + keyId")]
    D --> E["Baca batch + signature"]
    E --> F["Ed25519 verify<br/>(kunci publik sesuai keyId; dicabut = tolak)"]
    F --> G["Keluaran: badge Valid / Tidak Valid<br/>di /batch/[id] & signatureVerified di API"]
```

**AES-256-GCM (data payout):**

```mermaid
flowchart LR
    A["Masukan: farmerPayout<br/>(plaintext, server-side)"] --> B["IV acak 12 B (CSPRNG)<br/>AAD = batch:id:owner:pemilikId"]
    B --> C["AES-256-GCM encrypt<br/>kunci 32 B dari ENCRYPTION_KEY"]
    C --> D[("PostgreSQL<br/>{v, iv, tag 16 B, ciphertext} hex")]
    D --> E{"RBAC: ADMIN / QC /<br/>PETANI pemilik?"}
    E -- Ya --> F["AAD dihitung ulang di server<br/>decrypt + verifikasi tag"]
    F -- "Tag valid" --> G["Keluaran: plaintext (hanya untuk pemanggil berhak)"]
    F -- "Tag/AAD/kunci salah" --> H["Galat (fail-closed): tanpa plaintext"]
    E -- Tidak --> I["Field tidak dikembalikan / 403"]
```

| Komponen | Masukan | Proses | Keluaran | Representasi data |
| :--- | :--- | :--- | :--- | :--- |
| `signBatchData` | Payload kanonik JSON + kunci privat PKCS#8 | Ed25519 (deterministik) | Tanda tangan 64 B | Base64 di kolom `signature`, `keyId` teks |
| `verifyBatchSignature` | Payload + signature + `keyId` | Pilih kunci publik per `keyId`, cek daftar cabut, verifikasi | `true`/`false` | Boolean (status UI/API) |
| `enkripsiPayoutBatch` | Plaintext, `batchId`, `pemilikId` | IV acak, AES-256-GCM dengan AAD | Envelope JSON | Hex (`iv` 24 karakter, `tag` 32 karakter, ciphertext) |
| `dekripsiPayoutBatch` | Envelope, `batchId`, `pemilikId` dari DB | Validasi format, hitung ulang AAD, dekripsi+cek tag | Plaintext atau galat | UTF-8 string |
| `hashKataSandi` | Kata sandi | scrypt N=2¹⁴, r=8, p=1, salt 16 B | `scrypt$<salt>$<hash>` | Hex (64 B hash) |

### 3. Sumber Keacakan & Pembangkitan Kunci (CSPRNG)

Semua nilai acak (kunci, IV, salt, token sesi) berasal dari **CSPRNG sistem operasi** lewat `crypto.randomBytes` / `crypto.generateKeyPairSync` — bukan `Math.random()`.

```bash
# Kunci AES-256-GCM (32 byte -> 64 karakter hex)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Pasangan kunci Ed25519 (PKCS#8 privat + SPKI publik, PEM)
node -e "const c=require('crypto');const k=c.generateKeyPairSync('ed25519',{publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});console.log(k.privateKey+k.publicKey)"
```

Simpan hasilnya **hanya** di `.env` lokal / secret environment (lihat [`.env.example`](.env.example): `ENCRYPTION_KEY`, `ED25519_PRIVATE_KEY_PEM`, `ED25519_PUBLIC_KEY_PEM`, `ED25519_ACTIVE_KEY_ID`, `ED25519_PUBLIC_KEYS_JSON`, `ED25519_REVOKED_KEY_IDS`). Jangan pernah meng-commit nilai asli. Rotasi & pencabutan kunci: `KEPUTUSAN.md` bagian 5. Jika kunci wajib tidak ada atau tidak valid, aplikasi **gagal tertutup** (menolak menandatangani / mendekripsi).

### 4. Pengujian Kriptografi

`npm test` (Vitest) menjalankan 25 tes: 7 Ed25519 (termasuk rotasi, pencabutan, data diubah), 7 AES-256-GCM (ciphertext/tag/AAD/kunci diubah, kunci hilang), 4 scrypt, 5 integrasi API (`RBAC`, anti-IDOR, payout terenkripsi di DB), dan 2 integrasi Open-Meteo. Peta lengkap ada di [`docs/keterlacakan.md`](docs/keterlacakan.md).
