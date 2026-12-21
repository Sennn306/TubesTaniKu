# KPI Keamanan Komputasi Siber (KKS) — TubesTaniKu

## Feedback Dosen yang Wajib Diselesaikan

- [ ] **Tugas 1:** Sesuaikan DFD dengan penggunaan data contoh. Hubungkan penyimpanan lokal dan verifikasi tanda tangan (Ed25519) ke antarmuka.
- [ ] **Tugas 2:** Terapkan pembatasan peran (RBAC) pada operasi panen dan lanjutkan perbaikan temuan `CRITICAL` sesuai catatan risiko sisa.

## Checklist KPI Per Milestone

### sec-0.1 — Tugas 1 (Threat Modeling & Risiko)

- [ ] `security/asset-inventory.md` dan `security/dfd.md` sesuai produk yang berjalan (ID elemen, >= 2 trust boundary, tandai aset yang dilindungi kriptografi).
- [ ] `security/threat-model.md`: minimal 10 ancaman STRIDE spesifik (menunjuk elemen DFD & aset terdampak).
- [ ] `security/risk-register.md`: 5 risiko prioritas dengan alasan kemungkinan & dampak spesifik kondisi TaniKu + rencana kontrol.

### sec-0.2 — Tugas 2 (Kontrol Akses & Hardening)

- [ ] `security/access-tests.md`: matriks akses per peran (`PETANI`, `QC`, `ADMIN`), uji positif & negatif **sama banyak**, seluruh akses tidak sah tertolak.
- [ ] Password disimpan dengan hash lambat (bukti tanpa membocorkan data nyata).
- [ ] Hardening VM: SSH key-only, `permitrootlogin no`, indeks **Lynis >= 70** (`lynis-before.txt`, `lynis-after.txt`).
- [ ] Hardening container: pengguna non-root, capability dibatasi, port app (3000) dan db (5432) tidak dipublikasikan ke luar.
- [ ] `image-scan-before.txt`, `image-scan-after.txt` (**0 kerentanan CRITICAL** atau justifikasi tertulis), `sbom.cdx.json`.
- [ ] Setiap kontrol merujuk ID risiko dari Tugas 1.

### sec-0.3 — Tugas 3 (Jaringan/Data + Deteksi/Respons Insiden)

**Bagian A — Jaringan & Data**

- [ ] Firewall & segmentasi: `nmap` dari luar tidak menemukan port 3000 atau 5432; TLS tanpa protokol usang; `gitleaks` pada riwayat Git penuh bersih.
- [ ] Klasifikasi & perlindungan data + minimal 1 uji pemulihan backup dengan waktu tercatat.
- [ ] Perbandingan sebelum-sesudah terhadap risiko prioritas.

**Bagian B — Deteksi & Respons Insiden**

- [ ] Log terpusat dengan waktu tersinkron + minimal 3 skenario serangan yang memicu peringatan.
- [ ] Pemilahan peringatan: true positive vs false positive berdasarkan bukti log.
- [ ] Playbook incident response (peran, decision point, penahanan, pemulihan, target RTO/RPO) + 1 simulasi insiden & evaluasi.

### v1.0 — Final Project

- [ ] Minimal 2 skenario serangan dipetakan ke tactic & technique **MITRE ATT&CK** beserta kontrol pencegahan & deteksi.
- [ ] Uji ulang kontrol jaringan, data, pemulihan backup, dan 3 skenario deteksi pada rilis akhir.
- [ ] Asesmen kerentanan / uji penetrasi terbatas (izin & lingkup tertulis, nilai **CVSS**).
- [ ] Temuan High & Critical ditutup atau diterima dengan justifikasi + bukti uji ulang + matriks risiko -> kontrol -> bukti.
- [ ] Kebijakan keamanan & rencana perbaikan berprioritas (penanggung jawab, tenggat, residual risk).
- [ ] Uji end-to-end menunjukkan fungsi PAW + Kriptografi + KKS bekerja bersama + bukti pengajuan pencatatan ciptaan.
