# KPI Kriptografi — TubesTaniKu

## Feedback Dosen yang Wajib Diselesaikan

- [ ] **Tugas 1:** Lengkapi dokumentasi kebutuhan kriptografi, alur komponen, dan pembangkitan kunci untuk mendukung implementasi **Ed25519** yang sudah tersedia (`src/batchSigner.ts`).
- [ ] **Tugas 2:** Pastikan rilis memuat komponen AEAD (**AES-256-GCM**) atau MAC (bukan hanya komponen tanda tangan Tugas 1) beserta file `KEPUTUSAN.md`.

## Checklist KPI Per Milestone

### v0.1 — Tugas 1 (Fondasi & Komponen Dasar)

- [ ] Tabel kebutuhan kriptografi di README (minimal 3 data -> tujuan keamanan -> prioritas).
- [ ] Rancangan komponen: masukan-proses-keluaran, representasi data, sumber keacakan (CSPRNG).
- [ ] Pustaka terpelihara (bukan sandi klasik).
- [ ] Minimal 4 uji otomatis (>= 3 lulus, >= 1 uji negatif/batas).
- [ ] `AI_LOG.md` terbarui; tidak ada kunci privat/token/password/data pribadi di repo.

### v0.2 — Tugas 2 (Enkripsi Terautentikasi / AEAD)

- [ ] `KEPUTUSAN.md`: kebutuhan -> mekanisme -> alasan.
- [ ] Dokumentasi parameter: panjang kunci, nonce/IV unik, AAD, dan tag autentikasi (AES-256-GCM).
- [ ] Kunci dibangkitkan dengan CSPRNG & disimpan di luar repository; kegagalan bersifat _fail-closed_ (gagal tertutup).
- [ ] Minimal 4 skenario uji (>= 3 lulus): data/tag dimodifikasi & kunci salah **wajib ditolak**.

### v0.3 — Tugas 3 (Kunci Publik & Manajemen Kunci)

- [ ] **Bagian A:** Integrasi **Ed25519** ke alur utama aplikasi (penandatanganan & verifikasi `BatchPanen`), tabel peran kunci & alur data, minimal 5 skenario uji (>= 4 lulus, >= 1 uji negatif).
- [ ] **Bagian B:** 1 fitur kriptografi + manajemen kunci (pembangkitan, penyimpanan, rotasi/pencabutan), `KEPUTUSAN.md` membandingkan minimal 2 alternatif, minimal 2 uji fitur (>= 1 uji negatif). Tidak membuat algoritma sendiri.

### v1.0 — Final Project (Tenggat: Rabu, 6 Januari 2027)

- [ ] Rilis tag `v1.0` berjalan dan lulus uji dari **klon bersih** mengikuti README.
- [ ] Minimal 8 skenario uji otomatis (>= 3 uji negatif, >= 80% lulus, uji kritis lulus).
- [ ] Dokumentasi `README.md`, `KEPUTUSAN.md`, `EVALUASI.md`, `AI_LOG.md`, atribusi/lisensi.
- [ ] Laporan PDF 8 bagian (`NIM_Nama_FinalProjectKriptografi.pdf`) + bukti pengajuan pencatatan ciptaan (program komputer).
- [ ] Siap demo individual ±3 menit + ±2 menit tanya jawab.
