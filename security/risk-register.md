# Risk Register & Control Plan — TaniKu Platform

Dokumen ini merujuk ID ancaman `TH-xx` di [`threat-model.md`](threat-model.md). Skala 1 (sangat rendah) – 5 (sangat tinggi); skor = Likelihood × Impact. Kolom **Awal** adalah penilaian saat `v0.1`; kolom **Residual** adalah penilaian setelah kontrol Fase 1–3 terpasang pada arsitektur aktual (penilaian residual adalah estimasi penulis dan diverifikasi oleh uji pada kolom bukti, bukan hasil pentest independen).

## 1. Penilaian Risiko (Awal vs Residual)

| ID Threat | L awal | I awal | Skor awal | L residual | I residual | **Skor residual** | Alasan / kondisi aktual |
| :-- | :-: | :-: | :-: | :-: | :-: | :-: | :-- |
| **TH-01** | 4 | 4 | 16 | 2 | 4 | **8** | Login scrypt + sesi DB; sisa: belum ada _rate-limit_/lockout |
| **TH-03** | 5 | 3 | 15 | 1 | 3 | **3** | Data di PostgreSQL, RBAC + anti-IDOR, Ed25519 |
| **TH-10** | 3 | 5 | 15 | 2 | 4 | **8** | React escape + Zod; sisa: belum ada CSP |
| **TH-06** | 2 | 5 | 10 | 2 | 5 | **10** | Kunci di env server-only; sisa: bukan KMS/HSM, rotasi AES manual |
| **TH-08** | 4 | 2 | 8 | 3 | 2 | **6** | Batas panjang Zod & paginasi ≤ 50; sisa: tanpa _rate-limit_ HTTP |
| **TH-04** | 2 | 4 | 8 | 1 | 4 | **4** | Verifikasi Ed25519 tampil di UI/API |
| **TH-05** | 3 | 2 | 6 | 2 | 2 | **4** | Identitas pemilik tercatat; sisa: tanpa audit log terstruktur |
| **TH-07** | 2 | 3 | 6 | 1 | 4 | **4** | Payout AES-256-GCM + RBAC (impact naik karena kini ada PII nyata-simulasi) |
| **TH-09** | 3 | 2 | 6 | 1 | 2 | **2** | Timeout + fallback Open-Meteo |
| **TH-02** | 1 | 4 | 4 | 1 | 4 | **4** | Kunci publik dari env server |
| **TH-11** | — | — | — | 2 | 4 | **8** | IDOR dicegah `bolehMutasiBatch`; diuji otomatis |
| **TH-12** | — | — | — | 1 | 4 | **4** | RBAC QC/ADMIN di Action, API, layout |
| **TH-13** | — | — | — | 1 | 4 | **4** | AAD terikat konteks, fail-closed |
| **TH-14** | — | — | — | 2 | 4 | **8** | Sesi kedaluwarsa; sisa: tanpa revokasi massal |
| **TH-15** | — | — | — | 2 | 2 | **4** | Skema divalidasi, tidak dipakai untuk keputusan keamanan |
| **TH-16** | — | — | — | 2 | 4 | **8** | Trivy 0 CRITICAL; kerentanan HIGH/MEDIUM masih ada di `image-scan-after.txt` |

## 2. Lima Risiko Prioritas Awal (Tugas 1)

1. **R-01 (TH-01):** Spoofing akses portal QC tanpa autentikasi.
2. **R-02 (TH-03):** Manipulasi data panen & grade mutu.
3. **R-03 (TH-10):** Elevation of Privilege / XSS lewat input teks.
4. **R-04 (TH-06):** Kebocoran kunci privat kriptografi.
5. **R-05 (TH-08):** DoS lewat payload input tak terbatas.

## 3. Rencana Kontrol

| ID Risiko | Risiko | Rencana Kontrol | Tugas |
| :-- | :-- | :-- | :-- |
| **R-01** | Spoofing | Autentikasi sesi + RBAC 3 peran + pengerasan SSH | Tugas 2 |
| **R-02** | Tampering | PostgreSQL/Prisma, isolasi jaringan DB, root FS read-only, tanda tangan Ed25519 | Tugas 2 |
| **R-03** | Stored XSS / EoP | Validasi Zod, escape React, container non-root `cap_drop: ALL` | Tugas 2 & 3 |
| **R-04** | Kebocoran kunci | Isolasi server-side, env tanpa default, user non-root | Tugas 2 |
| **R-05** | DoS payload | Zod max length, paginasi, pembatasan SSH; _rate-limit_ (rencana) | Tugas 2 & 3 |

## 4. Status Implementasi Kontrol (Milestone `sec-0.2`)

| ID Kontrol | Risiko | STRIDE | Kontrol | Bukti | Status |
| :-- | :-- | :-- | :-- | :-- | :-: |
| **CTRL-01** | R-01 (TH-01) | Spoofing | Sesi cookie HttpOnly + scrypt; SSH hanya kunci (`PasswordAuthentication no`, `PermitRootLogin no`) | `src/lib/password.ts`, `security/access-tests.md`, `security/config/00-hardening.conf` | **TERPASANG & TERVERIFIKASI** |
| **CTRL-02** | R-02 (TH-03) | Tampering | PostgreSQL via Prisma; root FS `read_only: true`; port 5432 tidak dipublikasikan | `docker-compose.yml`, `security/hardening-notes.md`, `prisma/schema.prisma` | **TERPASANG & TERVERIFIKASI** |
| **CTRL-03** | R-03 (TH-10) | EoP | Non-root UID 1001; `cap_drop: ALL`; `no-new-privileges:true` | `Dockerfile`, `docker-compose.yml`, `security/hardening-notes.md` | **TERPASANG & TERVERIFIKASI** |
| **CTRL-04** | R-04 (TH-06) | Info Disclosure | `AllowUsers deploy`, `chmod 600`, Lynis **76** (≥ 70) | `security/lynis-after.txt`, `security/config/00-hardening.conf` | **TERPASANG & TERVERIFIKASI** |
| **CTRL-05** | R-05 (TH-08) | DoS | SSH `MaxAuthTries 3`, `LoginGraceTime 30`, `MaxSessions 2`; Zod v4; Trivy & SBOM | `src/lib/skema.ts`, `security/image-scan-after.txt`, `security/sbom.cdx.json` | **TERPASANG & TERVERIFIKASI** |

## 5. Kontrol Tambahan (Fase 1–3, arsitektur aktual)

| ID Kontrol | Risiko | Kontrol | Bukti | Status |
| :-- | :-- | :-- | :-- | :-: |
| **CTRL-06** | TH-01, TH-11, TH-12 | RBAC 3 peran (`User.role`), sesi di tabel `Session`, guard di Server Action, API, dan layout `/qc`; anti-IDOR `pemilikId === userId` | `src/lib/rbac.ts`, `src/lib/sesi.ts`, `test/api-v1.test.ts` | **TERPASANG & TERUJI OTOMATIS** (API); Server Action diuji manual |
| **CTRL-07** | TH-03, TH-04, TH-02 | Ed25519 pada alur nyata (create/update/seed), `keyId`, rotasi & pencabutan | `src/lib/batchSigner.ts`, `test/batchSigner.test.ts`, `KEPUTUSAN.md` | **TERPASANG & TERUJI OTOMATIS** |
| **CTRL-08** | TH-07, TH-13 | AES-256-GCM untuk payout dengan AAD kontekstual, fail-closed | `src/lib/aeadCipher.ts`, `test/aeadCipher.test.ts`, `test/api-v1.test.ts` | **TERPASANG & TERUJI OTOMATIS** |
| **CTRL-09** | TH-06 | `docker-compose.yml` tanpa nilai rahasia default (`:?` wajib diisi); `.env.example` hanya placeholder | `docker-compose.yml`, `.env.example` | **TERPASANG** |
| **CTRL-10** | TH-16 | Hapus `npm`/`corepack`/yarn dari image runner; Trivy ulang → 0 CRITICAL | `Dockerfile`, `security/image-scan-after.txt` | **TERPASANG & TERVERIFIKASI** |
| **CTRL-11** | TH-09, TH-15 | Open-Meteo: host tetap, timeout, validasi skema, fallback | `src/lib/cuaca-microhub.ts`, `test/cuaca-microhub.test.ts` | **TERPASANG & TERUJI OTOMATIS** |

## 6. Risiko Sisa (Residual) & Rencana

| ID | Risiko sisa | Skor | Rencana / Penerimaan |
| :-- | :-- | :-: | :-- |
| RR-01 | Tanpa _rate-limit_/lockout pada login & API (TH-01, TH-08) | 8 | Rencana `sec-0.3`: rate-limit di reverse proxy/aplikasi |
| RR-02 | Tanpa pencatatan peristiwa keamanan terstruktur (login gagal, 401/403, kegagalan verifikasi/AEAD) (TH-05) | 4–8 | Rencana `sec-0.3` (logging + deteksi) |
| RR-03 | Tanpa header CSP / security headers (TH-10) | 8 | Tambahkan melalui `next.config.ts`/Nginx |
| RR-04 | Kunci di env, bukan KMS; rotasi AES manual/offline (TH-06) | 10 | Diterima untuk skala proyek; lihat `KEPUTUSAN.md` 5.4–5.5 |
| RR-05 | TLS reverse proxy, uji pemulihan backup, playbook IR belum terdokumentasi (`sec-0.3`) | — | Di luar cakupan Fase 4; dijadwalkan terpisah |
| RR-06 | Kerentanan HIGH/MEDIUM non-CRITICAL pada image & dependensi | 8 | Pantau Trivy berkala; perbarui dependensi |
