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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
