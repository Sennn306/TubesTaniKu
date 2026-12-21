# KEPUTUSAN.md — Keputusan Desain Kriptografi TubesTaniKu

Dokumen ini mencatat **kebutuhan → mekanisme → parameter → alternatif → manajemen & rotasi kunci** untuk seluruh komponen kriptografi TaniKu. Seluruh primitif memakai pustaka standar Node.js `crypto` (OpenSSL); **tidak ada algoritma buatan sendiri**.

- Kode terkait: [`src/lib/batchSigner.ts`](src/lib/batchSigner.ts), [`src/lib/aeadCipher.ts`](src/lib/aeadCipher.ts), [`src/lib/password.ts`](src/lib/password.ts), [`src/lib/sesi.ts`](src/lib/sesi.ts)
- Uji terkait: `test/batchSigner.test.ts` (7), `test/aeadCipher.test.ts` (7), `test/password.test.ts` (4), `test/api-v1.test.ts` (5, integrasi alur nyata)
- Semua nilai contoh di dokumen ini sintetis; **tidak ada kunci/rahasia nyata** di repositori (lihat `.env.example`).

---

## 1. Ringkasan Keputusan

| # | Kebutuhan | Mekanisme terpilih | Lokasi |
| :-: | :--- | :--- | :--- |
| K-1 | Keaslian & integritas data `BatchPanen` (grade/berat tidak boleh dipalsukan) | **Ed25519** (tanda tangan digital, RFC 8032) | `batchSigner.ts` |
| K-2 | Kerahasiaan + integritas data sensitif petani (kontak/rekening payout) | **AES-256-GCM** (AEAD, NIST SP 800-38D) dengan AAD kontekstual | `aeadCipher.ts` |
| K-3 | Penyimpanan kata sandi pengguna | **scrypt** (RFC 7914), salt acak per pengguna | `password.ts` |
| K-4 | Token sesi tak dapat ditebak | 32 byte CSPRNG (`crypto.randomBytes`) → 64 hex, disimpan di tabel `Session` | `sesi.ts` |

---

## 2. K-1 — Tanda Tangan Digital Ed25519 (`BatchPanen`)

### 2.1 Kebutuhan
Konsumen harus dapat memastikan bahwa `farmerName`, `commodityName`, `weightKg`, `grade`, `isOrganic`, dan `pemilikId` sebuah batch **tidak diubah** sejak dicatat oleh pihak berwenang (ancaman STRIDE `TH-03`, `TH-04`). Dibutuhkan **keaslian + integritas + (idealnya) non-repudiation**, dengan kunci verifikasi yang dapat dipublikasikan.

### 2.2 Mekanisme & Parameter

| Parameter | Nilai |
| :--- | :--- |
| Algoritma | Ed25519 (EdDSA atas Curve25519, ±128-bit security) |
| Kunci privat | PKCS#8 PEM, env `ED25519_PRIVATE_KEY_PEM` (server-only) |
| Kunci publik | SPKI PEM, env `ED25519_PUBLIC_KEY_PEM` / peta `ED25519_PUBLIC_KEYS_JSON` |
| Pesan yang ditandatangani | `JSON.stringify` payload **kanonik** (urutan properti tetap: `farmerName, commodityName, weightKg, grade, isOrganic, pemilikId`; spasi pada komoditas diganti `_`) |
| Representasi tanda tangan | 64 byte → **Base64**, disimpan di kolom `BatchPanen.signature` |
| Penanda kunci | kolom `BatchPanen.keyId` (default `ed25519-v1`) |
| Keacakan | Ed25519 deterministik (tidak butuh nonce per tanda tangan → tidak ada risiko nonce-reuse seperti ECDSA) |

Alur: `POST /api/v1/batch-panen` / Server Action `simpanBatchPanen` → bangun payload kanonik → `signBatchData` → simpan `signature` + `keyId`. Pada `PATCH` payload ditandatangani ulang. Halaman `/batch/[id]` dan API memanggil `verifyBatchSignature` dan menampilkan status valid/tidak valid.

**Sifat fail-closed:** kunci privat tidak ada → `signBatchData` melempar galat; `keyId` aktif ada di `ED25519_REVOKED_KEY_IDS` → penandatanganan ditolak; `keyId` batch dicabut atau kunci publiknya tidak ditemukan → verifikasi **gagal (tidak valid)**.

**Cakupan yang perlu diketahui:** tanda tangan hanya melindungi field batch di atas; **tidak** mencakup `QualityCheck` maupun `encryptedFarmerPayout` (yang dilindungi GCM, bagian 3). Penyerang berhak-tulis-DB yang mengganti `pemilikId` tanpa kunci privat akan terdeteksi karena `pemilikId` ikut ditandatangani.

### 2.3 Perbandingan Alternatif

| Kriteria | **Ed25519 (dipilih)** | ECDSA P-256 | RSA-PSS 3072 | HMAC-SHA256 |
| :--- | :--- | :--- | :--- | :--- |
| Jenis | Asimetris | Asimetris | Asimetris | Simetris (MAC) |
| Non-repudiation / verifikasi publik | Ya | Ya | Ya | **Tidak** (verifier memegang kunci yang sama) |
| Ukuran tanda tangan / kunci | 64 B / 32 B | ~64–72 B / 32 B | 384 B / ~600 B | 32 B / 32 B |
| Risiko implementasi | Rendah (deterministik, tanpa nonce) | Sedang (nonce buruk membocorkan kunci privat) | Sedang (padding, parameter) | Rendah |
| Dukungan Node.js `crypto` | Bawaan | Bawaan | Bawaan | Bawaan |
| Kecepatan | Sangat cepat | Cepat | Lambat (sign) | Sangat cepat |

**Alasan:** hanya algoritma asimetris yang memenuhi kebutuhan "siapa pun dapat memverifikasi tanpa dapat memalsukan"; di antaranya Ed25519 paling sederhana, paling aman terhadap kesalahan implementasi, dan bawaan Node.js. HMAC ditolak karena tidak memberi non-repudiation. RSA ditolak karena ukuran/kecepatan tanpa manfaat tambahan untuk kasus ini.

---

## 3. K-2 — Enkripsi Terautentikasi AES-256-GCM (Data Payout Petani)

### 3.1 Kebutuhan
Kontak/rekening payout petani (`BatchPanen.encryptedFarmerPayout`) adalah PII (ancaman `TH-07`). Harus **rahasia** dari publik/DB-dump, **tidak bisa dimanipulasi diam-diam**, dan **terikat pada konteks** sehingga ciphertext tidak dapat dipindahkan ke batch/pemilik lain.

### 3.2 Parameter IV / Tag / AAD

| Parameter | Nilai | Catatan |
| :--- | :--- | :--- |
| Algoritma | `aes-256-gcm` | AEAD |
| Kunci | 32 byte (64 hex) dari env `ENCRYPTION_KEY` | Divalidasi regex `^[0-9a-fA-F]{64}$`; selain itu galat (fail-closed) |
| **IV / nonce** | **12 byte (96-bit)**, `crypto.randomBytes(12)` **baru untuk setiap enkripsi** | Ukuran rekomendasi NIST SP 800-38D; IV disimpan bersama ciphertext (tidak rahasia) |
| **Tag autentikasi** | **16 byte (128-bit)** (`authTagLength: 16`) | Tag diverifikasi sebelum plaintext dilepas; panjang IV/tag dicek ketat saat dekripsi |
| **AAD** | `batch:<batchId>:owner:<pemilikId>` (`unassigned` bila tidak ada pemilik) | **Dihitung ulang di server** saat dekripsi dari `(batchId, pemilikId)` di DB, bukan dibaca dari penyimpanan |
| Format simpan | JSON `{"v":1,"iv":"<hex>","tag":"<hex>","ciphertext":"<hex>"}` | `v` = versi skema envelope (disiapkan untuk rotasi) |

**Batas keamanan IV acak:** dengan IV 96-bit acak, NIST membatasi ≤ 2³² enkripsi per kunci. Volume TaniKu (ratusan–ribuan baris) jauh di bawah batas; bila skala meningkat, lakukan rotasi kunci (bagian 5.2).

**Fail-closed:** kunci hilang/salah panjang, IV/tag/ciphertext tidak valid, tag tidak cocok, atau AAD berbeda → `dekripsiData` melempar galat. Pemanggil (API, halaman `/qc`) menangkap galat dan **tidak menampilkan plaintext**; antarmuka hanya menampilkan pesan gagal-dekripsi tanpa detail internal.

**Kontrol akses (lapisan terpisah dari kripto):** dekripsi hanya dijalankan bila `bolehAksesDataSensitifBatch` → ADMIN/QC, atau PETANI **pemilik** (anti-IDOR). Enkripsi menjaga data saat disimpan; RBAC menentukan siapa yang boleh meminta dekripsi.

### 3.3 Perbandingan Alternatif

| Kriteria | **AES-256-GCM (dipilih)** | ChaCha20-Poly1305 | AES-256-CBC + HMAC-SHA256 | AES-256-GCM-SIV |
| :--- | :--- | :--- | :--- | :--- |
| Jenis | AEAD | AEAD | Encrypt-then-MAC (rakitan sendiri) | AEAD tahan nonce-reuse |
| Dukungan Node.js `crypto` | Bawaan | Bawaan | Bawaan | **Tidak bawaan** |
| Akselerasi perangkat keras | AES-NI | Cepat tanpa AES-NI | AES-NI | Butuh pustaka eksternal |
| AAD native | Ya | Ya | Manual (rawan salah rakit) | Ya |
| Risiko | Nonce reuse fatal → dimitigasi IV acak 96-bit + batas volume | Nonce reuse fatal | Salah urutan MAC/padding oracle | Rendah |

**Alasan:** GCM adalah AEAD standar yang tersedia langsung, mendukung AAD (kunci pengikatan konteks), dan didukung AES-NI. ChaCha20-Poly1305 setara secara keamanan dan menjadi cadangan jika target perangkat tanpa AES-NI. CBC+HMAC ditolak karena harus dirakit manual (risiko kesalahan). GCM-SIV tidak tersedia di pustaka standar.

---

## 4. K-3 & K-4 — Kata Sandi dan Sesi

| Aspek | Keputusan |
| :--- | :--- |
| Hash kata sandi | `scrypt` N=16384 (2¹⁴), r=8, p=1, keluaran 64 byte, salt 16 byte CSPRNG per pengguna; format `scrypt$<salt_hex>$<hash_hex>`; pembandingan `timingSafeEqual` |
| Alternatif | **Argon2id** (pemenang PHC, rekomendasi OWASP utama) butuh dependensi native eksternal; **bcrypt** batas 72 byte & tidak memory-hard; **PBKDF2** tidak memory-hard. scrypt dipilih karena memory-hard dan bawaan Node.js. |
| Catatan | Parameter N=2¹⁴ adalah minimum OWASP untuk scrypt (N=2¹⁷ pada memori lebih besar disarankan bila server memadai); dapat dinaikkan tanpa mengubah format karena parameter berada pada kode (kandidat peningkatan: simpan parameter di string hash). |
| Token sesi | `crypto.randomBytes(32)` (256-bit), disimpan di `Session`, cookie `sesi` **HttpOnly**, `SameSite=Lax`, `Secure` di produksi, kedaluwarsa 8 jam, divalidasi ke DB pada setiap permintaan |

---

## 5. Manajemen & Rotasi Kunci

### 5.1 Pembangkitan (CSPRNG)

Seluruh kunci dibangkitkan dengan CSPRNG OS melalui Node.js `crypto` dan **tidak pernah di-commit**:

```bash
# AES-256-GCM: 32 byte acak -> 64 hex
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Ed25519: pasangan kunci PKCS#8 / SPKI (PEM)
node -e "const {publicKey,privateKey}=require('crypto').generateKeyPairSync('ed25519',{publicKeyEncoding:{type:'spki',format:'pem'},privateKeyEncoding:{type:'pkcs8',format:'pem'}});console.log(privateKey);console.log(publicKey)"
```

### 5.2 Penyimpanan & Distribusi

| Kunci | Tempat simpan | Siapa yang dapat membaca | Dilarang |
| :--- | :--- | :--- | :--- |
| `ENCRYPTION_KEY` | Env var server / `.env` lokal (di-`.gitignore`); di Docker via `docker-compose.yml` `${ENCRYPTION_KEY:?wajib diisi}` (**tanpa nilai default**) | Proses Node.js (UID 1001) | Repo, log, bundle klien, image Docker |
| `ED25519_PRIVATE_KEY_PEM` | Env var server (wajib diisi di compose) | Proses Node.js | Repo, klien |
| `ED25519_PUBLIC_KEY_PEM`, `ED25519_PUBLIC_KEYS_JSON` | Env var; bersifat publik | Siapa pun | — |
| Hash kata sandi | Tabel `User` | Hanya server | Plaintext |

Modul kripto ditandai `import "server-only"` sehingga build gagal bila diimpor ke Client Component. `.env.example` hanya berisi *placeholder*.

### 5.3 Rotasi & Pencabutan Ed25519 (diimplementasikan, ada uji)

1. Bangkitkan pasangan kunci baru; pilih `keyId` baru (mis. `ed25519-v2`).
2. Tambahkan **kunci publik lama** ke `ED25519_PUBLIC_KEYS_JSON` (`{"ed25519-v1":"<PEM>"}`) agar batch lama tetap dapat diverifikasi.
3. Set `ED25519_ACTIVE_KEY_ID=ed25519-v2`, `ED25519_PRIVATE_KEY_PEM=<privat baru>`, dan `ED25519_PUBLIC_KEY_PEM=<publik baru>`; deploy ulang.
4. Batch baru/yang di-`PATCH` ditandatangani dengan `ed25519-v2` (kolom `keyId` ikut tersimpan); batch lama tetap valid dengan `v1`.
5. **Pencabutan (kunci bocor):** tambahkan `keyId` ke `ED25519_REVOKED_KEY_IDS`. Efek: batch bertanda kunci itu menjadi **tidak valid** (fail-closed) dan kunci tersebut tidak dapat dipakai menandatangani. Batch yang sah harus ditandatangani ulang oleh QC/ADMIN dengan kunci baru setelah ditinjau.

Uji: `batchSigner.test.ts` #5 (rotasi: batch lama valid, tertolak saat dicabut) dan #6 (penandatanganan ditolak saat kunci aktif dicabut), #7 (privat tidak dikonfigurasi → gagal).

### 5.4 Rotasi AES-256-GCM (prosedur; belum ada skrip otomatis)

1. Bangkitkan `ENCRYPTION_KEY` baru (5.1).
2. Jalankan skrip satu kali (di lingkungan terisolasi) yang untuk setiap baris: `dekripsiPayoutBatch` dengan kunci lama → `enkripsiPayoutBatch` dengan kunci baru (IV baru) dalam satu transaksi `prisma.$transaction`.
3. Ganti env ke kunci baru dan deploy; hapus kunci lama dengan aman.

> [!NOTE]
> **Keterbatasan yang diakui:** envelope `v:1` belum membawa `keyId` AES sehingga tidak mendukung dua kunci aktif bersamaan; rotasi AES saat ini **offline (re-enkripsi massal)**. Peningkatan yang direncanakan: menambah `kid` pada envelope (`v:2`) agar rotasi bertahap. Skrip re-enkripsi belum ditulis (di luar cakupan Fase 4, tanpa perubahan kode sumber).

### 5.5 Perbandingan Alternatif Manajemen Kunci

| Kriteria | **Env var + `.env` terisolasi (dipilih)** | KMS/Vault (mis. HashiCorp Vault, cloud KMS) | Kunci di tabel DB |
| :--- | :--- | :--- | :--- |
| Kompleksitas / biaya | Rendah (cocok skala tugas) | Tinggi | Rendah |
| Pemisahan kunci dari data | Ya (kunci tidak di DB) | Terbaik (HSM, audit, rotasi otomatis) | **Tidak** (dump DB membocorkan kunci + data) |
| Audit pemakaian kunci | Tidak ada | Ada | Tidak ada |
| Rotasi | Manual (5.3, 5.4) | Otomatis | Manual |

Rekomendasi produksi: pindah ke KMS/Vault; keputusan saat ini mencerminkan skala proyek dan tetap menjaga prinsip kunci ≠ data.

---

## 6. Strategi Pengujian Negatif

| Fitur | Uji negatif (file) |
| :--- | :--- |
| Ed25519 | data dimodifikasi, tanda tangan rusak, kunci publik salah, `keyId` dicabut, kunci privat hilang (`batchSigner.test.ts` #2,#3,#4,#5,#6,#7) |
| AES-256-GCM | ciphertext diubah, tag diubah, kunci salah, AAD payload diubah, konteks `batchId`/`pemilikId` berbeda, `ENCRYPTION_KEY` hilang/bukan hex 256-bit (`aeadCipher.test.ts` #2–#7) |
| scrypt | kata sandi salah, format hash rusak (`password.test.ts` #3,#4) |
| Integrasi API | PETANI lain (IDOR) tidak menerima `farmerPayout` terdekripsi; DB menyimpan payout terenkripsi, bukan plaintext (`api-v1.test.ts` Endpoint 1 & 2) |

Hasil `npm test` terakhir: **5 file, 25 tes lulus**.
