# Dokumentasi Keamanan — TaniKu

## Matriks Akses (RBAC)

| Aksi / Izin (`resource:aksi`) | Tamu | PENGGUNA | ADMIN |
| :--- | :---: | :---: | :---: |
| Melihat katalog publik (`/`) | Ya | Ya | Ya |
| Membuat item (`item:buat`) | Tidak (401) | Ya | Ya |
| Menghapus item milik sendiri | Tidak (401) | Ya | Ya |
| Menghapus item milik pengguna lain (`item:kelola-semua`) | Tidak (401) | Tidak (404) | Ya |
| Melihat daftar pengguna (`pengguna:lihat`) | Tidak (401) | Tidak (403) | Ya |
| Mengubah peran pengguna (`pengguna:ubah-peran`) | Tidak (401) | Tidak (403) | Ya |
