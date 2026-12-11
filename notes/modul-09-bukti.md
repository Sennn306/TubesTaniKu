# Bukti Pengujian Modul 9 — Bagian 1 (`/api/v1/cuaca`)

## 1. Pengujian Respons `200 OK` (`CUACA_API_URL=https://api.open-meteo.com/v1/forecast`)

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

## 2. Pengujian Respons `503 Service Unavailable` (`CUACA_API_URL=https://api.open-meteo.invalid/v1/forecast`)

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

Log server saat kegagalan jaringan:
```text
cuaca: gagal TypeError
 GET /api/v1/cuaca 503 in 836ms (next.js: 662ms, application-code: 174ms)
```

---

## 3. Pengujian Integrasi API (`npm run test:run` — Modul 9 Bagian 4)

- **Basis data uji**: `produk_test` (via `.env.test`)
- **Jumlah baris `BatchPanen` di basis data pengembangan (`tubestaniku`)**:
  - Sebelum uji: `1`
  - Sesudah uji: `1` (tidak tersentuh)

```text
> tubestaniku@0.1.0 test:run
> vitest run

 RUN  v5.1.2 C:/Kuliah/Tugas/tubestaniku

 ✓ tests/api/batch-panen.test.ts (9 tests)
 ✓ tests/api/batch-panen-id.test.ts (6 tests)

 Test Files  2 passed (2)
      Tests  15 passed (15)
   Start at  09:52:45
   Duration  3.56s
```

---

## 4. Uji Mutasi Validasi `422 -> 400` (Modul 9 Bagian 5)

Mutasi sementara pada `validationProblem()` di `src/lib/api-problem.ts` (`status: 422` diubah menjadi `400`):

```text
 FAIL  tests/api/batch-panen.test.ts > API /api/v1/batch-panen > POST kasus galat (field wajib kosong) mengembalikan status 422
 FAIL  tests/api/batch-panen.test.ts > API /api/v1/batch-panen > POST kasus galat (nilai kategori di luar pilihan) mengembalikan status 422
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400

 Test Files  2 failed | 2 passed (4)
      Tests  3 failed | 18 passed (21)
```

Setelah kode dikembalikan ke `status: 422` dan dijalankan ulang: `4 passed (4)`, `21 passed (21)`.
