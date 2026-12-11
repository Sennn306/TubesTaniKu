# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

- **Nama/NIM** : Adrenalin Syahrobby / 105224030
- **Repositori** : https://github.com/Sennn306/TubesTaniKu.git (branch `praktikum/modul-09`)

---

## 1. Layanan Eksternal

- **Nama Layanan**: Open-Meteo Weather Forecast API
- **URL Dokumentasi**: https://open-meteo.com/en/docs
- **Data yang Diambil**: Suhu udara terkini pada ketinggian 2 meter (`current=temperature_2m`) beserta waktu pengukuran (`time`) untuk koordinat default `lat = -6.23`, `lon = 106.78` dengan zona waktu `timezone=Asia/Jakarta`, yang dipetakan menjadi `{ suhuC: number; waktu: string }`.
- **Ketentuan Pemakaian**: Layanan gratis untuk penggunaan non-komersial tanpa API key; tidak boleh dipanggil secara langsung dari pengujian otomatis (wajib di-mock/stub) dan tidak boleh di-cache pada endpoint `/api/v1/cuaca` (`Cache-Control: no-store`).
- **Nama Environment Variable (tanpa nilai rahasia)**:
  - `DATABASE_URL`
  - `CUACA_API_URL`
  - `CUACA_API_KEY` (opsional/komentar untuk layanan berkunci)
- **Isi `.env.example`**:
  ```env
  DATABASE_URL=
  CUACA_API_URL=
  CUACA_API_KEY=
  ```
- **Timeout, Validasi, dan Fallback** ([`src/lib/eksternal/cuaca.ts`](../../src/lib/eksternal/cuaca.ts)):
  - **Timeout**: `fetch(url, { signal: AbortSignal.timeout(3000) })` (batas waktu 3.000 ms).
  - **Validasi**: Respons JSON divalidasi menggunakan skema Zod `{ current: { time: string, temperature_2m: number } }` melalui `safeParse`.
  - **Fallback**: Jika `!res.ok`, format respons berubah, atau `fetch` melempar galat (`TypeError`, `TimeoutError`, dll.), fungsi mencatat `console.error(...)` dan mengembalikan `null` tanpa melempar galat. Pada [`src/app/api/v1/cuaca/route.ts`](../../src/app/api/v1/cuaca/route.ts), nilai `null` menghasilkan respons HTTP `503 Service Unavailable` berformat RFC 9457 (`application/problem+json`). Pada UI [`src/components/KartuCuaca.tsx`](../../src/components/KartuCuaca.tsx), nilai `null` menampilkan pesan peringatan amber sehingga katalog tetap dapat digunakan.
- **Keluaran `curl -i` (`200` dan `503`)**:
  - **Respons `200 OK`**:

    ```http
    HTTP/1.1 200 OK
    vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
    cache-control: no-store
    content-type: application/json
    Date: Fri, 11 Dec 2026 00:14:30 GMT
    Connection: keep-alive
    Keep-Alive: timeout=5
    Transfer-Encoding: chunked

    {"suhuC":27.6,"waktu":"2026-12-11T07:00"}
    ```

  - **Respons `503 Service Unavailable`** (`CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`):

    ```http
    HTTP/1.1 503 Service Unavailable
    vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
    content-type: application/problem+json; charset=utf-8
    Date: Fri, 11 Dec 2026 00:17:45 GMT
    Connection: keep-alive
    Keep-Alive: timeout=5
    Transfer-Encoding: chunked

    {"type":"https://taniku.local/problems/service-unavailable","title":"Service Unavailable","status":503,"detail":"Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.","instance":"/api/v1/cuaca"}
    ```

---

## 2. Strategi Cache

- **Isi `next.config.ts`**:

  ```ts
  import type { NextConfig } from "next";

  const nextConfig: NextConfig = {
    output: "standalone",
    experimental: {
      agentFeedback: true,
    },
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };

  export default nextConfig;
  ```

- **Tabel Data Bersama vs Per Pengguna**:

  | Data / Sumber                                                                             | Jenis               | Direktif / Mekanisme                                      | Profil `cacheLife` | Tag Cache       | Fungsi Pembatalan                                                    |
  | :---------------------------------------------------------------------------------------- | :------------------ | :-------------------------------------------------------- | :----------------- | :-------------- | :------------------------------------------------------------------- |
  | Daftar `BatchPanen` publik (`daftarBatchPanenPublik` di `src/lib/layanan/batch-panen.ts`) | Data bersama        | `"use cache"`                                             | `"hours"`          | `"batch-panen"` | `revalidateTag("batch-panen", "max")` pada `POST`, `PATCH`, `DELETE` |
  | Data cuaca (`ambilCuaca` di `src/lib/eksternal/cuaca.ts` & `GET /api/v1/cuaca`)           | Dinamis / real-time | Tidak di-cache (`<Suspense>` + `Cache-Control: no-store`) | —                  | —               | —                                                                    |
  | Sesi pengguna (`src/lib/sesi.ts`)                                                         | Per pengguna        | Cookie HTTP                                               | —                  | —               | —                                                                    |

- **Hasil Pengamatan Empat Waktu `"Data diambil pukul HH.MM.SS WIB"`**:
  1. Muat ulang 1–3 sebelum `PATCH`: `10.26.00 WIB` (tetap sama selama 3 kali muat ulang karena dilayani dari cache `"use cache"`).
  2. Setelah `PATCH` (`curl`), muat ulang ke-1 (masih data lama / _stale_): `10.26.00 WIB` (semantik _Stale-While-Revalidate_ dari `revalidateTag("batch-panen", "max")`).
  3. Setelah `PATCH` (`curl`), muat ulang ke-2 (data baru hasil regenerasi): `10.28.15 WIB` (cache baru sudah selesai diregenerasi).
  4. Muat ulang ke-3 setelah `PATCH`: `10.28.15 WIB` (tetap sama hingga `10.30 WIB` karena dilayani dari cache baru).

---

## 3. Kondisi Antarmuka

- **Kondisi Memuat (`src/app/loading.tsx` / `<Suspense>` fallback)**:
  `[Galat.png]`
- **Kondisi Sebagian (`KartuCuaca` saat `CUACA_API_URL` gagal, katalog tetap tampil)**:
  `[KondisiSebagian.png]`
- **Kondisi Galat (`src/app/error.tsx` saat `Home()` melempar galat)**:
  `[Galat.png]`

---

## 4. Pengujian API

- **Tabel Rencana & Hasil Uji (Berdasarkan `docs/api/openapi.yaml`)**:

  | Endpoint                          | Skenario                                                         |   Status Harapan   |                  Hasil Uji (`npm run test:run`)                  |
  | :-------------------------------- | :--------------------------------------------------------------- | :----------------: | :--------------------------------------------------------------: |
  | `GET /api/v1/batch-panen`         | Ambil daftar batch (1 data sintetis)                             |       `200`        |                  Lulus (`200`, 1 data + `meta`)                  |
  | `GET /api/v1/batch-panen`         | Query tidak valid (`halaman=0`, `batas=100`, `komoditas=Jagung`) |       `400`        |            Lulus (`400`, `application/problem+json`)             |
  | `POST /api/v1/batch-panen`        | Buat `BatchPanen` baru yang valid                                | `201` + `Location` | Lulus (`201`, `Location`, `revalidateTag("batch-panen", "max")`) |
  | `POST /api/v1/batch-panen`        | JSON rusak                                                       |       `400`        | Lulus (`400`, `application/problem+json`, tanpa `revalidateTag`) |
  | `POST /api/v1/batch-panen`        | Field wajib kosong (`farmerName: ""`)                            |       `422`        | Lulus (`422`, `application/problem+json`, tanpa `revalidateTag`) |
  | `POST /api/v1/batch-panen`        | Nilai kategori di luar pilihan (`"Jagung"`)                      |       `422`        | Lulus (`422`, `application/problem+json`, tanpa `revalidateTag`) |
  | `POST /api/v1/batch-panen`        | Duplikasi `(farmerName, commodityName)`                          |       `409`        | Lulus (`409`, `application/problem+json`, tanpa `revalidateTag`) |
  | `GET /api/v1/batch-panen/{id}`    | Ambil detail batch dengan `id` valid                             |       `200`        |                          Lulus (`200`)                           |
  | `GET /api/v1/batch-panen/{id}`    | Ambil detail batch dengan `id` tidak ada (`999999`)              |       `404`        |            Lulus (`404`, `application/problem+json`)             |
  | `PATCH /api/v1/batch-panen/{id}`  | Pembaruan sebagian valid (`{ weightKg: 45 }`)                    |       `200`        |       Lulus (`200`, `revalidateTag("batch-panen", "max")`)       |
  | `PATCH /api/v1/batch-panen/{id}`  | Body kosong `{}`                                                 |       `422`        | Lulus (`422`, `application/problem+json`, tanpa `revalidateTag`) |
  | `DELETE /api/v1/batch-panen/{id}` | Hapus batch valid lalu `GET` ulang                               |  `204` lalu `404`  |          Lulus (`204`, `revalidateTag`, `GET` -> `404`)          |
  | `DELETE /api/v1/batch-panen/{id}` | Hapus batch dengan `id` tidak ada (`999999`)                     |       `404`        | Lulus (`404`, `application/problem+json`, tanpa `revalidateTag`) |
  | `GET /api/v1/cuaca`               | `ambilCuaca()` mengembalikan data tiruan                         | `200` + `no-store` |             Lulus (`200`, `Cache-Control: no-store`)             |
  | `GET /api/v1/cuaca`               | `ambilCuaca()` mengembalikan `null`                              |       `503`        |            Lulus (`503`, `application/problem+json`)             |
  | `ambilCuaca()` (unit)             | Respons valid, `503`, format berubah, `TimeoutError`             |   data / `null`    |                       Lulus (4 kasus uji)                        |

- **Keluaran `npm run test:run`**:

  ```text
  ✓ tests/api/batch-panen.test.ts (9 tests)
  ✓ tests/api/batch-panen-id.test.ts (6 tests)
  ✓ tests/eksternal/cuaca.test.ts (4 tests)
  ✓ tests/api/cuaca.test.ts (2 tests)

  Test Files  4 passed (4)
       Tests  21 passed (21)
    Duration  6.25s
  ```

- **Keluaran `npx @redocly/cli lint docs/api/openapi.yaml`**:

  ```text
  docs\api\openapi.yaml: validated in 94ms

  Woohoo! Your API description is valid. 🎉
  You have 1 warning. (operation-4xx-response pada GET /cuaca)
  ```

- **Tautan Koleksi Postman**: `[ISI: Tautan atau berkas koleksi Postman]`

- **Bukti Uji Mutasi (`422 -> 400` pada `validationProblem`)**:
  - **Sebelum dikembalikan (`status: 400`)**:
    ```text
    FAIL  tests/api/batch-panen.test.ts > API /api/v1/batch-panen > POST kasus galat (field wajib kosong) mengembalikan status 422
    AssertionError: expected 400 to be 422 // Object.is equality
    Test Files  2 failed | 2 passed (4)
         Tests  3 failed | 18 passed (21)
    ```
  - **Sesudah dikembalikan (`status: 422`)**:
    `Test Files 4 passed (4)`, `Tests 21 passed (21)`, dan `git diff src/lib/api-problem.ts` kosong.

---

## 5. Keputusan Teknis

1. **Pemilihan Profil `cacheLife("hours")`**:
   Daftar `BatchPanen` pada katalog tidak berubah setiap detik, namun tetap perlu diperbarui secara berkala. Profil `"hours"` menjaga beban query ke PostgreSQL tetap rendah dengan tetap memiliki batas kedaluwarsa otomatis apabila tidak ada mutasi.
2. **Penggunaan `revalidateTag("batch-panen", "max")` (bukan `{ expire: 0 }`)**:
   Pada Route Handler (`POST`, `PATCH`, `DELETE`), `revalidateTag("batch-panen", "max")` menerapkan semantik _Stale-While-Revalidate_ sehingga respons mutasi API tidak terblokir menunggu regenerasi halaman, sementara cache diperbarui di latar belakang untuk permintaan berikutnya.
3. **Teknik Tiruan (`vi.mock` dan `vi.stubGlobal`)**:
   `vi.mock` digunakan untuk mengganti modul impor seperti `server-only`, `next/cache`, dan `@/lib/eksternal/cuaca`, sedangkan `vi.stubGlobal("fetch", ...)` digunakan untuk meniru `fetch` global agar uji otomatis tidak bergantung pada jaringan eksternal dan dapat menguji skenario `503`, perubahan skema, maupun `TimeoutError` secara deterministik.

---

## 6. Kendala dan Penyelesaian

1. **Konflik Peer Dependency `vitest@5.1.2` dengan `@types/node@^20`**:
   Saat memasang `vitest`, npm menolak resolusi karena `vitest@5.1.2` mensyaratkan `@types/node@"^22.0.0 || >=24.0.0"`. Diselesaikan dengan memperbarui `@types/node` ke `^24` agar selaras dengan Node.js `v24.18.0`.
2. **Alias `@/*` Tidak Terbaca di `tests/` saat Menjalankan Vitest**:
   `tests/api/*.test.ts` gagal mengimpor `@/lib/prisma` karena folder `tests/**/*.ts` belum terdaftar pada `include` di `tsconfig.json` dan `vite-tsconfig-paths` digantikan oleh opsi bawaan `resolve: { tsconfigPaths: true }` di `vitest.config.mts`. Diselesaikan dengan menambahkan `"tests/**/*.ts"` ke `tsconfig.json` dan mengaktifkan `resolve.tsconfigPaths: true`.
3. **Galat `server-only` di Lingkungan Uji Node.js (Vitest)**:
   Mengimpor `src/lib/prisma.ts` atau `src/lib/eksternal/cuaca.ts` di Vitest memicu galat dari paket `server-only` karena dijalankan di luar bundler RSC Next.js. Diselesaikan dengan menambahkan `tests/setup.ts` berisi `vi.mock("server-only", () => ({}))` melalui `setupFiles` di `vitest.config.mts`.

---

## 7. Catatan Pemanfaatan AI

- **Alat / Agent**: Antigravity (Gemini 4 Hydrogen)
- **Ringkasan Prompt per Bagian**:
  1. _Persiapan_: Memeriksa struktur proyek, menyiapkan Vitest 5, membuat basis data uji `produk_test`, `.env.test`, serta skrip `db:test`.
  2. _Bagian 1_: Menambahkan `CUACA_API_URL` di `.env.local` & `.env.example`, membuat `src/lib/eksternal/cuaca.ts`, `src/app/api/v1/cuaca/route.ts`, memperbarui `docs/api/openapi.yaml`, dan menguji `200`/`503`.
  3. _Bagian 2_: Membuat `daftarBatchPanenPublik()` (`"use cache"`, `cacheLife("hours")`, `cacheTag("batch-panen")`), memperbarui `src/app/page.tsx`, dan menambahkan `revalidateTag("batch-panen", "max")` pada `POST`/`PATCH`/`DELETE`.
  4. _Bagian 3_: Membuat `KartuCuaca.tsx` dengan `<Suspense>`, menyesuaikan teks domain TaniKu (`micro-hub`), serta memperbarui `src/app/loading.tsx` dan `src/app/error.tsx`.
  5. _Bagian 4_: Menyusun `vitest.config.mts`, tabel rencana uji dari OpenAPI, dan pengujian integrasi API (`tests/api/batch-panen.test.ts` & `tests/api/batch-panen-id.test.ts`) pada `produk_test`.
  6. _Bagian 5_: Membuat `tests/eksternal/cuaca.test.ts` dan `tests/api/cuaca.test.ts`, melakukan uji mutasi `422 -> 400`, verifikasi akhir, serta `git commit` & `git push`.
  7. _Dokumen Teknis_: Menyusun `docs/praktikum/modul-09.md` dari artefak repositori dan bukti pengujian.
- **Cara Verifikasi**: Menjalankan `npm run test:run` (21 uji lolos pada `produk_test`), `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, serta pemeriksaan `git diff` dan `git status`.
