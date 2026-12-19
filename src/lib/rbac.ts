import "server-only";
import type { Role } from "../../generated/prisma/client";
import type { DataSesi } from "@/lib/sesi";

/**
 * Hanya peran PETANI dan ADMIN yang boleh membuat BatchPanen baru.
 */
export function bolehTambahBatch(role: Role): boolean {
  return role === "PETANI" || role === "ADMIN";
}

/**
 * Anti-IDOR pada mutasi BatchPanen (ubah / hapus):
 * - ADMIN boleh mengelola semua batch.
 * - PETANI hanya boleh mengubah/menghapus batch miliknya sendiri (`batch.pemilikId === sesi.userId`).
 * - QC ditolak (403).
 */
export function bolehMutasiBatch(
  sesi: DataSesi,
  pemilikId: number | null | undefined
): boolean {
  if (sesi.role === "ADMIN") return true;
  if (sesi.role === "PETANI") {
    return typeof pemilikId === "number" && pemilikId === sesi.userId;
  }
  return false;
}

/**
 * Hanya peran QC dan ADMIN yang boleh membuat atau menghapus QualityCheck
 * serta mengakses portal /qc.
 */
export function bolehKelolaQualityCheck(role: Role): boolean {
  return role === "QC" || role === "ADMIN";
}

/**
 * Akses data sensitif terenkripsi AES-256-GCM (kontak & rekening payout petani):
 * - Publik (tanpa sesi): Tolak
 * - ADMIN: Boleh semua
 * - QC: Boleh sesuai tugas verifikasi & pencairan micro-hub
 * - PETANI: Hanya miliknya sendiri (anti-IDOR)
 */
export function bolehAksesDataSensitifBatch(
  sesi: DataSesi | null,
  pemilikId: number | null | undefined
): boolean {
  if (!sesi) return false;
  if (sesi.role === "ADMIN" || sesi.role === "QC") return true;
  if (sesi.role === "PETANI") {
    return typeof pemilikId === "number" && pemilikId === sesi.userId;
  }
  return false;
}
