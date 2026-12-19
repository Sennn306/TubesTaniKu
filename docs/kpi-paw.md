# KPI Pemrograman Aplikasi Web (PAW) — Teori & Praktikum

## Feedback Dosen yang Wajib Diselesaikan

- [ ] **Tugas 1:** Hubungkan pesan validasi dengan kolom isian (`aria-describedby` / inline field error) dan lengkapi pemberitahuan keberhasilan formulir.
- [ ] **Tugas 2:** Pertahankan kesesuaian implementasi Milestone 2 dengan kegiatan praktikum.

## Checklist KPI Per Milestone

### v0.1 — Tugas 1 (Antarmuka, Responsivitas, Aksesibilitas)

- [ ] React + TypeScript + Tailwind CSS, minimal 3 halaman relevan & 5 komponen reusable.
- [ ] Minimal 1 formulir dengan validasi sisi klien & pesan error jelas + notifikasi sukses.
- [ ] Responsif pada ponsel (<= 640 px), tablet (768 px), dan desktop (>= 1024 px).
- [ ] HTML semantik, label formulir jelas, **Lighthouse Accessibility >= 85** (catat mode, perangkat, versi Chrome, halaman yang diuji).
- [ ] README awal lengkap + tangkapan layar + laporan Lighthouse.

### v0.2 — Tugas 2 (Server Logic, Prisma ORM 7, PostgreSQL)

- [ ] Next.js App Router + Server Actions + PostgreSQL + Prisma ORM 7 (>= 2 entitas berelasi: `BatchPanen` & `QualityCheck`).
- [ ] CRUD lengkap pada kedua entitas, data persisten setelah reload, dan seed data sintetis (`prisma generate` & seeding berjalan eksplisit).
- [ ] Validasi sisi server dengan **Zod** dan pesan error jelas per field.
- [ ] Minimal 10 skenario uji (8 CRUD + 2 relasi data, >= 90% lulus) + >= 3 bukti penolakan input tidak valid oleh server.
- [ ] Tidak ada kredensial/secret di repo; gunakan `.env.example`.

### v0.3 — Tugas 3 (REST API, Integrasi, Auth & Keamanan Aplikasi)

**Bagian A — API & Integrasi Layanan**

- [ ] Minimal 5 endpoint REST di `/api/v1/*` dengan metode HTTP & status code tepat.
- [ ] Standar error konsisten menggunakan **Problem Details (RFC 9457)**.
- [ ] Minimal 1 layanan eksternal gratis/sandbox yang terintegrasi nyata dalam alur aplikasi (dengan indikator loading & penanganan gagal).
- [ ] Dokumentasi OpenAPI di `docs/api/openapi.yaml` sesuai implementasi.
- [ ] Pengujian otomatis **Vitest** untuk minimal 5 endpoint (kasus normal & error, wajib lulus).

**Bagian B — Autentikasi, Otorisasi, & Keamanan**

- [ ] Autentikasi + pengelolaan sesi aman.
- [ ] Otorisasi berbasis peran (minimal 2 peran; target TaniKu: `PETANI`, `QC`, `ADMIN`) di route, API, dan Server Actions.
- [ ] Kontrol kepemilikan data (anti-IDOR) di sisi server.
- [ ] Identifikasi minimal 5 kategori **OWASP Top 10:2025**, mitigasi, uji negatif (tanpa sesi, salah peran, objek milik orang lain), dokumentasi di `docs/keamanan.md`.

### v1.0 — Tugas 4 / Final Project

- [ ] `docs/kebutuhan.md` (ID kebutuhan, deskripsi, prioritas, kriteria penerimaan; >= 80% terpenuhi).
- [ ] `docs/keterlacakan.md` (matriks keterlacakan kebutuhan -> kode -> bukti uji -> integrasi Kripto & KKS).
- [ ] Deployment publik lewat **HTTPS** + database operasional + migrasi berjalan + workflow **CI** (lint/test/build).
- [ ] `docs/evaluasi/` (4 dimensi): Fungsionalitas, Usability (**SUS** versi Indonesia), Performa Lighthouse (`LCP <= 2,5 s`, `INP <= 200 ms`, `CLS <= 0,1` — catat sebagai data lab), dan Keamanan.
- [ ] `README.md`, `AI_LOG.md`, `ATTRIBUTION.md`, `LICENSE`, tag `v1.0` + GitHub Release, laporan PDF, dan bukti pengajuan **pencatatan ciptaan DJKI**.
