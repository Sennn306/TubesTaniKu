# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

Nama/NIM   : Mahasiswa Praktikum Pengembangan Aplikasi Web
Repositori : https://github.com/Sennn306/tubestaniku
Pustaka    : better-auth 1.7.30

## 1. Rancangan Autentikasi

- **Metode masuk & strategi sesi**: Autentikasi menggunakan email dan kata sandi (`emailAndPassword: { enabled: true }`) melalui Better Auth 1.7.30 dengan adaptor Prisma 7 (`prismaAdapter(prisma, { provider: "postgresql" })`). Sesi disimpan di basis data pada tabel `session` dengan masa berlaku bawaan **7 hari**. Peramban hanya menerima token acak pada cookie `better-auth.session_token` yang bersifat `httpOnly` (dan `secure` pada mode produksi).
- **Algoritma hash kata sandi & batas panjang**: Better Auth menggunakan algoritma `scrypt` secara bawaan dengan *salt* per pengguna. Panjang kata sandi dibatasi **8 sampai 128 karakter** (`minPasswordLength: 8`, `maxPasswordLength: 128`). Pesan galat saat masuk dibuat netral (`"Email atau kata sandi salah."`) agar penyerang tidak dapat menebak email yang terdaftar.
- **Pembuatan akun ADMIN & proteksi `role`**: Akun yang mendaftar melalui formulir umum selalu mendapat peran bawaan `PENGGUNA`. Kolom `role` pada `user.additionalFields` dikonfigurasi dengan `input: false` sehingga API pendaftaran menolak/mengabaikan nilai `role` dari *request body*. Akun `ADMIN` hanya dibuat melalui skrip sisi server `prisma/jadikan-admin.ts`.

## 2. Matriks Akses

| Aksi / Izin (`resource:aksi`) | Tamu | PENGGUNA | ADMIN |
| :--- | :---: | :---: | :---: |
| Melihat katalog publik (`/`) | Ya | Ya | Ya |
| Membuat item (`item:buat`) | Tidak (401) | Ya | Ya |
| Menghapus item milik sendiri | Tidak (401) | Ya | Ya |
| Menghapus item milik pengguna lain (`item:kelola-semua`) | Tidak (401) | Tidak (404) | Ya |
| Melihat daftar pengguna (`pengguna:lihat`) | Tidak (401) | Tidak (403) | Ya |
| Mengubah peran pengguna (`pengguna:ubah-peran`) | Tidak (401) | Tidak (403) | Ya |

- **Aturan kepemilikan objek**: Entitas `BatchPanen` memiliki kolom opsional `pemilikId String?` yang merujuk ke `User.id`. Bagi peran `PENGGUNA`, `cakupanItem(p)` mengembalikan `{ pemilikId: p.id }` sehingga kueri hanya membaca/menghapus data miliknya sendiri. Bagi `ADMIN` (yang memiliki izin `item:kelola-semua`), `cakupanItem(p)` mengembalikan `{}`.
- **Kode status penolakan**:
  - `401 Unauthorized`: belum masuk atau sesi tidak sah.
  - `403 Forbidden`: pengguna dikenali tetapi perannya tidak memiliki izin.
  - `404 Not Found`: objek tidak ditemukan atau berada di luar cakupan kepemilikan pengguna.

## 3. Penegakan di Server

- **Daftar pintu masuk**:
  - `src/app/dasbor/page.tsx`: Server Component dalam `<Suspense>` yang memanggil `sesiWajib()` (`lib/dal.ts`) dan `daftarItemMilik(p)` (`lib/layanan/item.ts`).
  - `src/app/dasbor/actions.ts`: Server Action `buatItem` dan `hapusItem` memeriksa `ambilSesi()`, izin `boleh(p, "item:buat")`, validasi Zod (tanpa `pemilikId`), serta kepemilikan via `buatItemMilik` / `hapusItemMilik`.
  - `src/app/api/v1/items/[id]/route.ts`: Route Handler `DELETE` memeriksa `ambilSesi()` (401), validasi `id` Zod (400), dan `hapusItemMilik(p, id)` (404 jika bukan milik pengguna, 204 jika berhasil).
  - `src/app/api/v1/pengguna/route.ts`: Route Handler `GET` memeriksa `ambilSesi()` (401), `boleh(p, "pengguna:lihat")` (403), dan mengembalikan DTO minimal `{ id, name, email, role }`.
- **Peran `proxy.ts` & uji cookie palsu**: `src/proxy.ts` hanya melakukan pemeriksaan optimistik keberadaan cookie `better-auth.session_token` pada `matcher: ["/dasbor/:path*", "/admin/:path*"]` dan mengalihkan ke `/masuk` jika kosong. Pengamanan sesungguhnya tetap berada di `lib/dal.ts` (`auth.api.getSession`), Server Action, dan Route Handler; menyisipkan cookie palsu tetap ditolak oleh `sesiWajib()` dan dialihkan ke `/masuk`.

## 4. Bukti Uji Akses Tidak Sah

### Tabel Skenario Uji

| Peran | Permintaan | Status Diharapkan | Status Aktual |
| :--- | :--- | :---: | :---: |
| Tamu (tanpa sesi) | `DELETE /api/v1/items/{id}` | 401 | 401 |
| PENGGUNA B (IDOR) | `DELETE /api/v1/items/{id}` (milik A) | 404 | 404 |
| PENGGUNA A (pemilik) | `DELETE /api/v1/items/{id}` (milik A) | 204 | 204 |
| ADMIN | `DELETE /api/v1/items/{id}` (milik A) | 204 | 204 |
| Tamu (tanpa sesi) | `GET /api/v1/pengguna` | 401 | 401 |
| PENGGUNA A | `GET /api/v1/pengguna` | 403 | 403 |
| ADMIN | `GET /api/v1/pengguna` | 200 | 200 |
| Tamu (tanpa sesi) | Server Action `hapusItem` | Pesan masuk, sisa 1 | Pesan masuk, sisa 1 |
| PENGGUNA B (IDOR) | Server Action `hapusItem` (milik A) | Tidak ditemukan, sisa 1 | Tidak ditemukan, sisa 1 |
| PENGGUNA A (pemilik) | Server Action `hapusItem` (milik A) | Dihapus, sisa 0 | Dihapus, sisa 0 |

### Keluaran `npx vitest run` (10 uji akses tidak sah lulus)

```text
 ✓ tests/api/aksesitem.test.ts (7 tests)
 ✓ tests/aksi/hapus-item.test.ts (3 tests)

 Test Files  2 passed (2)
      Tests  10 passed (10)
```

Seluruh suite proyek (`npx vitest run`): **6 test files passed, 31 tests passed**.

### Keluaran Uji Regresi (saat `cakupanItem` diubah sementara menjadi `() => ({})`)

```text
 FAIL  tests/aksi/hapus-item.test.ts > Server Action hapusItem dipanggil langsung > pengguna lain (IDOR)
AssertionError: expected 'Item dihapus.' to be 'Item tidak ditemukan.'

 FAIL  tests/api/aksesitem.test.ts > DELETE /api/v1/items/{id} > pengguna lain (IDOR)
AssertionError: expected 204 to be 404

 Test Files  2 failed (2)
      Tests  2 failed | 8 passed (10)
```

### Keluaran `curl` (401, 403, 200) & Uji Injeksi `role=ADMIN`

- **Tanpa sesi (401)**:
  `HTTP/1.1 401 Unauthorized` — `{"type":"about:blank","title":"Unauthorized","status":401,"detail":"Silakan masuk terlebih dahulu."}`
- **Sesi PENGGUNA A (403)**:
  `HTTP/1.1 403 Forbidden` — `{"type":"about:blank","title":"Forbidden","status":403,"detail":"Peran Anda tidak memiliki izin ini."}`
- **Sesi ADMIN (200)**:
  `HTTP/1.1 200 OK` — mengembalikan array `data` berisi `{ id, name, email, role }` tanpa kolom kata sandi atau token.
- **Uji injeksi `role=ADMIN`**:
  `POST /api/auth/sign-up/email` dengan payload `"role":"ADMIN"` untuk `penyusup@contoh.test` tetap menyimpan akun dengan `"role":"PENGGUNA"`.

## 5. Keputusan Teknis

- **Pemilihan Better Auth 1.x dibanding Auth.js v5**: Better Auth 1.7.30 sudah stabil (bukan beta seperti `next-auth@beta`), menyediakan adaptor resmi Prisma 7, mendukung `scrypt` bawaan, serta menyimpan sesi di basis data sehingga sesi dapat dicabut langsung.
- **Pemilihan 404 dibanding 403 untuk objek milik pengguna lain**: Mengembalikan `404 Not Found` mencegah *ID enumeration* (penyerang tidak dapat mengetahui apakah suatu ID item benar-benar ada di basis data atau tidak).

## 6. Kendala dan Penyelesaian

1. `npx auth@latest generate` gagal memuat konfigurasi karena `import "server-only"` pada `src/lib/prisma.ts`. Diselesaikan dengan melepas sementara baris tersebut saat generate lalu mengembalikannya.
2. Konflik rute paralel antara `src/app/masuk` (Modul 5) dan `src/app/(auth)/masuk` (Modul 10). Diselesaikan dengan menghapus direktori `src/app/masuk` lama.

## 7. Catatan Pemanfaatan AI

- **Alat**: Asisten AI (Antigravity).
- **Perintah utama**: Penyiapan lingkungan Better Auth, pembuatan konfigurasi skema Prisma, Server Actions, DAL, matriks otorisasi, Route Handler, serta suite uji Vitest.
- **Verifikasi**: Seluruh hasil diverifikasi langsung melalui `npx prisma migrate dev`, `npx vitest run` (31/31 lulus), uji regresi IDOR (gagal saat filter dilepas), `npm run lint` (bersih), dan pengujian `curl` (401/403/200 serta injeksi peran).
