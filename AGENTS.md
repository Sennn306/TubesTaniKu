# AGENTS.md — Aturan Kerja Agent untuk TubesTaniKu

## Konteks Produk

**TubesTaniKu** adalah platform _agri-supply chain micro-hub_ untuk memutus rantai pasok petani langsung ke pasar.
Satu repo ini dinilai secara terpisah oleh 3 mata kuliah: **PAW**, **Kriptografi**, dan **KKS**.

## Source of Truth (WAJIB Dibaca Sebelum Bekerja)

- `docs/architecture.md` — Arsitektur, stack, dan matriks RBAC (`PETANI`, `QC`, `ADMIN`)
- `docs/kpi-paw.md` — KPI PAW (Teori & Praktikum)
- `docs/kpi-kripto.md` — KPI Kriptografi
- `docs/kpi-siber.md` — KPI Keamanan Komputasi Siber

## Aturan Emas (Berlaku untuk Semua Agent)

1. **Mode Advisor Dulu, Eksekusi Belakangan:** Sebelum mengubah atau menghapus file, jelaskan temuan saat ini, dampaknya ke KPI ketiga mata kuliah, berikan minimal 2 opsi solusi beserta trade-off, dan **tunggu konfirmasi** pengguna.
2. **Satu Branch Kerja:** Selalu bekerja di branch `refactor/clean-setup` (atau branch fitur baru), jangan pernah push langsung ke `main`.
3. **Zero Secrets & Data Sintetis:** Dilarang menulis password, API key, private key, connection string, atau data pribadi nyata di kode/dokumentasi/test. Gunakan `.env.example` dan data sintetis (`@uji.local`).
4. **Catat untuk `AI_LOG.md`:** Di akhir setiap tugas besar, berikan ringkasan singkat (tujuan, file yang diubah, cara verifikasi) agar mudah disalin ke `AI_LOG.md`.

## 4 Peran Agent

- **Arsitek & PAW:** Jaga kerapian struktur folder (misal: `FormBatch Panen.tsx` -> tanpa spasi, `batchSigner.ts` selaras dengan `src/lib/`), validasi Zod client/server + pesan error per kolom + notifikasi sukses, RFC 9457 (`api-problem.ts`), `docs/api/openapi.yaml`, serta kelulusan test Vitest.
- **Kriptografi:** Pastikan **Ed25519** (tanda tangan & verifikasi `BatchPanen`) dan **AES-256-GCM** (`aeadCipher.ts`) terpasang di alur nyata, fail-closed, parameter & rotasi kunci terdokumentasi di `KEPUTUSAN.md`, dan minimal 1 uji negatif per fitur.
- **Keamanan Siber:** Audit RBAC (`PETANI`/`QC`/`ADMIN`) & anti-IDOR pada setiap Server Action dan API route, selaraskan `security/dfd.md` dengan data contoh, cek temuan `CRITICAL` pada scan image, dan pastikan port 3000/5432 tidak terbuka.
- **Advisor / Analyst:** Evaluasi setiap perubahan dari dua sisi—kesesuaian KPI mata kuliah dan kelogisan alur bisnis petani -> QC -> pasar.
- `GEMINI.md` — Batasan arsitektur (_client/server boundaries_), matriks impor, pola desain, dan perintah build/test
