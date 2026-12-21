# Matriks Hak Akses dan Laporan Uji Akses (Access Tests) — TaniKu Platform

- **Milestone Penanda:** `sec-0.2` (disinkronkan dengan implementasi RBAC 3 peran & anti-IDOR `v0.3`)
- **Mata Kuliah:** Keamanan Komputasi dan Siber (Pekan 6) & Pemrograman Aplikasi Web (Bagian B)
- **Komponen Penilaian:** Autentikasi, Otorisasi, Least Privilege, Anti-IDOR, dan Pengujian Hak Akses

---

## 1. Matriks Kontrol Akses Berbasis Peran (RBAC Matrix)

Sistem TaniKu menerapkan pemisahan tugas (*Separation of Duty*) dan hak akses minimum (*Least Privilege*) menggunakan 3 peran aplikasi di basis data (`enum Role` pada `prisma/schema.prisma`: `PETANI`, `QC`, `ADMIN`), selaras dengan [`docs/architecture.md`](../docs/architecture.md) dan [`src/lib/rbac.ts`](../src/lib/rbac.ts). Seluruh akun uji bersifat sintetis (`@uji.local`).

| Peran Pengguna (*Subject*) | Katalog & Detail (`/`, `/batch/[id]`, `GET /api/v1/batch-panen`) | Tambah Batch (`/katalog/tambah`, `simpanBatchPanen`, `POST /api/v1/batch-panen`) | Ubah / Hapus Batch (`PATCH/DELETE /api/v1/batch-panen/[id]`, `hapusBatchPanen`) | Inspeksi Mutu (`/qc`, `tambah/hapusQualityCheck`, `POST /api/v1/.../quality-checks`) | Dekripsi Data Payout AES-256-GCM (`farmerPayout`) | Akses Langsung DB PostgreSQL (Port 5432) & SSH VM |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tamu / Konsumen Publik** *(tanpa sesi)* | **BACA (Allow)** | DITOLAK (`307` / `401`) | DITOLAK (`401`) | DITOLAK (`307` / `401`) | DITOLAK *(disembunyikan)* | DITOLAK *(isolasi jaringan / no shell)* |
| **`PETANI`** *(contoh: `petani@uji.local`)* | **BACA (Allow)** | **BOLEH** *(milik sendiri)* | **Hanya milik sendiri** *(lainnya `403` anti-IDOR)* | DITOLAK (`403`) | **Hanya milik sendiri** *(anti-IDOR)* | DITOLAK |
| **`QC`** *(contoh: `qc@uji.local`)* | **BACA (Allow)** | DITOLAK (`403`) | DITOLAK (`403`) | **BOLEH** *(tulis/hapus)* | **BOLEH** *(sesuai tugas verifikasi)* | DITOLAK |
| **`ADMIN`** *(contoh: `admin@uji.local`)* | **BACA (Allow)** | **BOLEH** | **BOLEH** *(semua batch)* | **BOLEH** *(tulis/hapus)* | **BOLEH** *(semua batch)* | DITOLAK *(hanya via aplikasi)* |
| **Pengelola Server VM (`deploy`)** | — | — | — | — | — | **SSH key-only** & maintenance lokal |

### Mekanisme Anti-IDOR di Sisi Server
- Kontrol kepemilikan selalu diperiksa di server (bukan sekadar menyembunyikan tombol di UI) melalui [`src/lib/rbac.ts`](../src/lib/rbac.ts):
  - `bolehMutasiBatch(sesi, pemilikId)`: mengizinkan `ADMIN` pada semua objek, mengizinkan `PETANI` **hanya jika** `batch.pemilikId === sesi.userId`, dan menolak `QC` (`403 Forbidden`).
  - `bolehAksesDataSensitifBatch(sesi, pemilikId)`: mengizinkan dekripsi `encryptedFarmerPayout` hanya bagi `ADMIN`, `QC`, atau `PETANI` pemilik (`batch.pemilikId === sesi.userId`). Untuk publik maupun `PETANI` lain, field `farmerPayout` tidak pernah dikembalikan.
- Gerbang awal [`src/proxy.ts`](../src/proxy.ts) memeriksa keberadaan cookie `sesi` untuk `/katalog/tambah`, `/batch/tambah`, dan `/qc`, namun **verifikasi keabsahan sesi dan peran selalu diulang di Server Component/Layout, Server Actions, dan Route Handlers**.

---

## 2. Bukti Penyimpanan Kata Sandi Menggunakan Fungsi Hash Lambat (*Slow Hash*)

Sesuai standar **NIST SP 800-63B-4** dan **OWASP Password Storage Cheat Sheet**, sistem tidak pernah menyimpan kata sandi dalam bentuk plaintext maupun algoritma *fast-hash* (seperti MD5 / SHA-256) yang rentan terhadap serangan akselerasi GPU / ASIC.

### A. Lapisan Aplikasi (Web Application)
- **Algoritma:** `scrypt` (Memory-Hard Password Hashing Function, RFC 7914).
- **Parameter Minimum:** N = 16384 (Cost / 2¹⁴), r = 8 (Block Size), p = 1 (Parallelization), panjang kunci turunan 64 byte, dengan salt acak kriptografis 16 byte per pengguna.
- **Implementasi:** Modul [`src/lib/password.ts`](../src/lib/password.ts) menggunakan `crypto.scryptSync` dan diverifikasi dengan `crypto.timingSafeEqual` untuk mencegah *timing attack*.
- **Mitigasi Timing Attack / User Enumeration pada Login:** [`src/app/masuk/actions.ts`](../src/app/masuk/actions.ts) memanggil `verifikasiKataSandi(kataSandi, DUMMY_SCRYPT_HASH)` meskipun email tidak ditemukan, dan mengembalikan pesan galat generik (`"Email atau kata sandi salah."`).
- **Format String Tersimpan (PHC-like Format):**
  ```text
  scrypt$<salt_hex>$<derived_key_hex>
  ```
- **Contoh Bukti String Hash Tersimpan (Data Sintetis / Redacted):**
  ```text
  scrypt$a8f13c72b5d49e102f6a8b7c3d1e4f50$0d1836d5c67d15f638249c535561739465c2b3d32bc9b39f98099e8759dc8921418b10b2ddb76bce49690c6edb834d9f26223c2a37037b3d924a039562526d57
  ```
- **Bukti Unit Test:** Berkas [`test/password.test.ts`](../test/password.test.ts) (**4/4 passed**) memverifikasi format salt acak, keabsahan kata sandi benar, penolakan kata sandi salah, dan penolakan hash rusak.

### B. Lapisan Sistem Operasi VM (`/etc/shadow`)
- Akun administratif `deploy` di OS Debian/Ubuntu dilindungi menggunakan algoritma hash lambat standar Linux terkini, yaitu **`yescrypt`** (awalan `$y$`).
- **Bukti Format `/etc/shadow` (Redacted):**
  ```text
  deploy:$y$j9T$t7K...<salt>...$<hash>:20358:0:99999:7:::
  ```

---

## 3. Laporan Hasil Pengujian Akses (Uji Positif vs Uji Negatif — Seimbang 1:1)

Jumlah pengujian akses negatif **sama banyaknya (1:1)** dengan pengujian akses positif (**10 Uji Positif vs 10 Uji Negatif**), mencakup seluruh 3 peran (`PETANI`, `QC`, `ADMIN`), skenario anti-IDOR, dan lapisan host/database.

### A. Uji Positif (Akses Sah Diizinkan)

| ID Uji | Peran / Subjek | Aksi & Sumber Daya yang Diminta | Masukan Uji | Hasil Diharapkan | Bukti / Hasil Pengujian | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UJ-POS-01** | Tamu Publik | `GET /` & `GET /api/v1/batch-panen` | Request tanpa cookie `sesi` | HTTP 200 OK; daftar batch tampil tanpa field sensitif `farmerPayout` | `test/api-v1.test.ts` (Endpoint 1): HTTP 200, `farmerPayout === undefined` | **PASS** |
| **UJ-POS-02** | Tamu Publik | `GET /batch/[id]` & `GET /api/v1/batch-panen/[id]` | ID batch valid tanpa cookie `sesi` | HTTP 200 OK; rincian & `signatureVerified: true` tanpa `farmerPayout` | `test/api-v1.test.ts` (Endpoint 2): HTTP 200, `signatureVerified === true`, tanpa payout | **PASS** |
| **UJ-POS-03** | `PETANI` / `QC` / `ADMIN` | `POST /masuk` (Login sah) | Email sintetis (`petani@uji.local` / `qc@uji.local`) & password cocok `scrypt` | Baris `Session` dibuat di DB, cookie `sesi` HttpOnly terbit, redirect `/katalog/tambah` (`PETANI`/`ADMIN`) atau `/qc` (`QC`) | `src/app/masuk/actions.ts` & `src/lib/sesi.ts` (verifikasi manual UI + unit `test/password.test.ts`) | **PASS** |
| **UJ-POS-04** | `PETANI` (`petani@uji.local`) | `POST /api/v1/batch-panen` & form `/katalog/tambah` | Cookie `sesi` `PETANI` + payload batch valid + `farmerPayout` simulasi | HTTP 201 Created + `Location`, tanda tangan Ed25519 tersimpan, payout terenkripsi AES-256-GCM; via form redirect `/batch/[id]?status=created` | `test/api-v1.test.ts` (Endpoint 1): HTTP 201, `signatureVerified === true`, DB tidak memuat plaintext | **PASS** |
| **UJ-POS-05** | `PETANI` *(pemilik)* | `GET /api/v1/batch-panen/[id]` | Cookie `sesi` `PETANI_1` atas batch miliknya | HTTP 200 OK; `farmerPayout` terdekripsi dikembalikan | `test/api-v1.test.ts` (Endpoint 2): `farmerPayout` terdekripsi cocok | **PASS** |
| **UJ-POS-06** | `PETANI` *(pemilik)* | `PATCH` & `DELETE /api/v1/batch-panen/[id]` | Cookie `sesi` `PETANI_1` atas batch miliknya (`PATCH` ubah berat; `DELETE` batch tanpa QC) | `PATCH` → 200 OK dengan re-signing Ed25519 valid; `DELETE` → 204 No Content | `test/api-v1.test.ts` (Endpoint 3 & 6): 200 (`signatureVerified: true`) & 204 | **PASS** |
| **UJ-POS-07** | `QC` (`qc@uji.local`) | `GET /qc` & `POST /api/v1/batch-panen/[id]/quality-checks` | Cookie `sesi` `QC` + payload inspeksi mutu valid | Portal `/qc` terbuka; API mengembalikan HTTP 201 Created | `test/api-v1.test.ts` (Endpoint 4 & 5): HTTP 201 Created | **PASS** |
| **UJ-POS-08** | `QC` (`qc@uji.local`) | `GET /api/v1/batch-panen/[id]` | Cookie `sesi` `QC` atas batch dengan `farmerPayout` | HTTP 200 OK; `farmerPayout` terdekripsi tersedia sesuai tugas verifikasi | `test/api-v1.test.ts` (Endpoint 2): `farmerPayout` terdekripsi cocok | **PASS** |
| **UJ-POS-09** | `ADMIN` (`admin@uji.local`) | `POST /api/v1/quality-checks` (serta pengelolaan penuh) | Cookie `sesi` `ADMIN` + payload valid | HTTP 201 Created | `test/api-v1.test.ts` (Endpoint 4 & 5): HTTP 201 Created | **PASS** |
| **UJ-POS-10** | Pengelola VM (`deploy`) | `SSH Login` ke VM Host via kunci | `ssh -i id_ed25519 deploy@<ip-vm>` | Login SSH berhasil tanpa password prompt | Verifikasi host (`security/hardening-notes.md`): masuk shell `deploy@debian:~$` | **PASS** |

---

### B. Uji Negatif (Akses Tidak Sah Wajib Ditolak)

| ID Uji | Peran / Subjek | Skenario Penetrasi / Akses Tidak Sah | Masukan Uji | Hasil Diharapkan | Bukti / Hasil Pengujian | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **UJ-NEG-01** | Tamu Tanpa Sesi | Akses langsung rute terproteksi `/katalog/tambah` atau `/qc` | `GET /katalog/tambah` atau `GET /qc` tanpa cookie `sesi` | Dicegat `src/proxy.ts`, dialihkan ke `/masuk` | Verifikasi `src/proxy.ts`: **HTTP 307 Temporary Redirect** ke `/masuk` | **PASS** |
| **UJ-NEG-02** | Tamu Tanpa Sesi | `POST /api/v1/batch-panen` atau Server Action `simpanBatchPanen` tanpa sesi | Request mutasi tanpa cookie `sesi` | API mengembalikan `401 Unauthorized` (RFC 9457); Server Action menolak | `test/api-v1.test.ts` (Endpoint 1): HTTP **401**, `application/problem+json` | **PASS** |
| **UJ-NEG-03** | Penyerang | Tebakan kata sandi salah pada `/masuk` | `POST /masuk` dengan email valid & password salah | `scrypt` menolak, tidak ada sesi terbit, pesan generik | `test/password.test.ts` (#3) & `src/app/masuk/actions.ts`: *"Email atau kata sandi salah."* | **PASS** |
| **UJ-NEG-04** | Salah Peran (`QC`) | `QC` mencoba membuat `BatchPanen` via API / `/katalog/tambah` | Cookie `sesi` `QC` pada `POST /api/v1/batch-panen` | Akses ditolak (`403 Forbidden`) | `test/api-v1.test.ts` (Endpoint 1): HTTP **403**; `src/app/katalog/tambah/page.tsx` merender 403 | **PASS** |
| **UJ-NEG-05** | Salah Peran (`PETANI`) | `PETANI` mencoba membuat `QualityCheck` atau mengakses `/qc` | Cookie `sesi` `PETANI` pada `POST /api/v1/batch-panen/1/quality-checks` | Akses ditolak (`403 Forbidden`) | `test/api-v1.test.ts` (Endpoint 4 & 5): HTTP **403**; `src/app/qc/layout.tsx` merender 403 | **PASS** |
| **UJ-NEG-06** | **Anti-IDOR (`PETANI_2`)** | Membaca data sensitif `farmerPayout` milik `PETANI_1` | Cookie `sesi` `petani2@uji.local` pada `GET /api/v1/batch-panen/1` | Data `farmerPayout` tidak dikembalikan | `test/api-v1.test.ts` (Endpoint 2): `farmerPayout === undefined` | **PASS** |
| **UJ-NEG-07** | **Anti-IDOR (`PETANI_2`)** | Mengubah batch panen milik `PETANI_1` | Cookie `sesi` `petani2@uji.local` pada `PATCH /api/v1/batch-panen/1` | Akses ditolak (`403 Forbidden`) | `test/api-v1.test.ts` (Endpoint 3): HTTP **403** | **PASS** |
| **UJ-NEG-08** | **Anti-IDOR (`PETANI_2`)** | Menghapus batch panen milik `PETANI_1` | Cookie `sesi` `petani2@uji.local` pada `DELETE /api/v1/batch-panen/2` | Akses ditolak (`403 Forbidden`) | `test/api-v1.test.ts` (Endpoint 6): HTTP **403** | **PASS** |
| **UJ-NEG-09** | Penyerang Jaringan | Login SSH sebagai `root` atau menggunakan password | `ssh root@<ip-vm>` / `ssh -o PubkeyAuthentication=no deploy@<ip-vm>` | Server menolak dengan tegas | Verifikasi host (`security/hardening-notes.md`): `Permission denied (publickey).` | **PASS** |
| **UJ-NEG-10** | Penyerang Luar | Akses langsung ke port PostgreSQL `5432` dari luar | `psql -h <ip-vm> -p 5432 -U postgres` | Port database tidak terekspos | Verifikasi host (`security/hardening-notes.md`): `Connection refused` / tidak listening | **PASS** |

---

## 4. Kesimpulan Kepatuhan Akses

1. **Seluruh 10 skenario uji negatif berhasil ditolak (100% rejection rate)** dan seimbang 1:1 dengan 10 skenario uji positif di ketiga lapisan (aplikasi web/API, basis data, dan host VM).
2. **RBAC 3 peran (`PETANI`, `QC`, `ADMIN`) & anti-IDOR telah ditegakkan di server** dan diverifikasi secara otomatis melalui Vitest (`test/api-v1.test.ts`), bukan lagi sekadar penyembunyian elemen antarmuka.
3. **Catatan keterbatasan:** Pengujian otomatis `test/api-v1.test.ts` memverifikasi seluruh Route Handlers dengan *mock store* terisolasi di memori; skenario login UI `/masuk`, `proxy.ts`, dan Server Actions diuji manual/verifikasi kode, dan *rate-limiting* login serta logging peristiwa keamanan terstruktur masih berstatus risiko sisa (`RR-01`, `RR-02`) di [`security/risk-register.md`](../security/risk-register.md).
