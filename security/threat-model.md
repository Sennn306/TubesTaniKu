# Threat Model (STRIDE) — TaniKu Platform

Analisis ancaman STRIDE berdasarkan `dfd.md` dan `asset-inventory.md` arsitektur aktual. ID `TH-01`…`TH-10` dipertahankan dari analisis awal agar rujukan `risk-register.md` tetap konsisten; deskripsi disesuaikan dan ancaman baru `TH-11`…`TH-16` ditambahkan.

| ID | STRIDE | Elemen DFD | Aset | Deskripsi Ancaman | Mitigasi di Kode / Infra |
| :-- | :-- | :-- | :-- | :-- | :-- |
| **TH-01** | **Spoofing** | `P-01`, `EE-01..03` | `DATA-06`, `DATA-07` | Penyerang menyamar sebagai Petani/QC/Admin (tebak/curi kredensial atau token sesi). | scrypt + salt, token sesi 256-bit di DB, cookie HttpOnly/SameSite, pesan login generik. *Residual:* belum ada _rate-limit_/lockout login. |
| **TH-02** | **Spoofing** | `P-06` | `DATA-10` | Penyerang memalsukan/menukar kunci publik saat verifikasi tanda tangan. | Kunci publik dari env server (bukan input pengguna), pemilihan per `keyId`, daftar pencabutan. |
| **TH-03** | **Tampering** | `DS-01`, `P-03/P-04` | `DATA-03` | Mengubah `grade`/`weightKg` batch lewat API/DB tanpa wewenang. | RBAC + anti-IDOR, Zod, tanda tangan Ed25519 (badge tidak valid bila diubah), PostgreSQL tidak terekspos. |
| **TH-04** | **Tampering** | `DF-08`, `DF-11` | `DATA-02` | Payload diubah tetapi tanda tangan lama dipakai ulang. | Verifikasi atas payload kanonik (termasuk `pemilikId`); uji `batchSigner.test.ts` #2, #3. |
| **TH-05** | **Repudiation** | `P-03/P-04` | `DATA-03`, `DATA-08` | Pelaku menyangkal mutasi data. | Identitas dari sesi + `pemilikId` pada batch, tanda tangan Ed25519. *Residual:* belum ada _audit log_ peristiwa keamanan terstruktur. |
| **TH-06** | **Information Disclosure** | `DS-02` | `DATA-01`, `DATA-05` | Kebocoran kunci privat/AES (repo, image, klien, log). | `.env.example` hanya placeholder, `server-only`, compose tanpa default, user non-root, Trivy/SBOM. *Residual:* kunci di env (bukan KMS). |
| **TH-07** | **Information Disclosure** | `P-07`, `DS-01` | `DATA-04` | PII payout petani terbaca publik atau lewat IDOR / dump DB. | AES-256-GCM + AAD; dekripsi hanya ADMIN/QC/pemilik; API publik tidak mengembalikan `farmerPayout`; uji IDOR `api-v1.test.ts`. |
| **TH-08** | **Denial of Service** | `P-03/P-04` | `COMP-01` | String sangat panjang / paginasi besar membebani server. | Batas panjang Zod, `batas` ≤ 50, kueri koleksi dalam satu transaksi. *Residual:* belum ada _rate-limit_ HTTP. |
| **TH-09** | **Denial of Service** | `P-08` | `COMP-08` | Layanan cuaca lambat/mati menahan render halaman. | Timeout 4 detik, _fallback_, `Suspense` + skeleton; uji `cuaca-microhub.test.ts`. |
| **TH-10** | **Elevation of Privilege / XSS** | `P-07` | `COMP-01` | Skrip disisipkan lewat `farmerName`/`notes`. | React meng-escape keluaran, validasi Zod, container non-root `cap_drop: ALL`. *Residual:* belum ada header CSP. |
| **TH-11** | **Elevation of Privilege** | `P-03/P-04`, `P-05` | `DATA-03`, `DATA-08` | **IDOR / BOLA:** PETANI mengubah/menghapus batch milik PETANI lain atau QC memutasi batch. | `bolehMutasiBatch` (`pemilikId === userId`), 403; uji Endpoint 3 & 6. |
| **TH-12** | **Elevation of Privilege** | `P-03/P-04` | `DATA-08` | Pengguna tanpa peran QC/ADMIN (anonim/PETANI) menulis `QualityCheck`. | `bolehKelolaQualityCheck`, 401/403; uji Endpoint 4 & 5; layout `/qc` memverifikasi peran. |
| **TH-13** | **Tampering / Info Disclosure** | `DF-08` | `DATA-04` | Ciphertext payout dipindah ke batch/pemilik lain atau diubah (tag/AAD). | AAD terikat `(batchId, pemilikId)` dihitung ulang di server; dekripsi fail-closed; `aeadCipher.test.ts` #2–#7. |
| **TH-14** | **Tampering** | `DS-01` (`Session`) | `DATA-07` | Fiksasi/pencurian sesi atau penggunaan sesi kedaluwarsa. | Token baru per login, sesi kedaluwarsa dihapus saat dibaca, cookie HttpOnly. *Residual:* tidak ada pembatalan semua sesi saat ganti sandi (fitur belum ada). |
| **TH-15** | **Spoofing / Tampering** | `EE-05`, `DF-14` | `DATA-12` | Respons layanan eksternal palsu/rusak memengaruhi tampilan. | HTTPS, host tetap, skema Zod, tidak memakai data cuaca untuk keputusan keamanan. |
| **TH-16** | **Tampering (rantai pasok)** | `COMP-11` | `DATA-11` | Dependensi/image berisi kerentanan. | `npm ci`, Trivy (0 CRITICAL), SBOM CycloneDX, `npm`/`corepack` dihapus dari image runner. |
