"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { skemaQualityCheck } from "@/lib/skema";
import { bacaSesi } from "@/lib/sesi";
import { bolehKelolaQualityCheck } from "@/lib/rbac";
import type { StatusForm } from "@/lib/status-form";

function ekstrakNilaiFormQC(formData: FormData): Record<string, string> {
  return {
    inspectorName: String(formData.get("inspectorName") ?? ""),
    score: String(formData.get("score") ?? "5"),
    notes: String(formData.get("notes") ?? ""),
  };
}

export async function tambahQualityCheck(
  batchId: number,
  _prev: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const nilai = ekstrakNilaiFormQC(formData);
  const sesi = await bacaSesi();
  if (!sesi) {
    return {
      sukses: false,
      pesan: "Silakan masuk terlebih dahulu.",
      nilai,
    };
  }

  if (!bolehKelolaQualityCheck(sesi.role)) {
    return {
      sukses: false,
      pesan:
        "Akses ditolak (403): Hanya peran QC atau ADMIN yang berwenang mencatat inspeksi mutu.",
      nilai,
    };
  }

  const mentah = Object.fromEntries(formData);
  const hasil = skemaQualityCheck.safeParse(mentah);

  if (!hasil.success) {
    return {
      sukses: false,
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian catatan inspeksi mutu.",
      nilai,
    };
  }

  try {
    await prisma.qualityCheck.create({
      data: { ...hasil.data, batchId },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") {
        return {
          sukses: false,
          galat: { inspectorName: ["Pemeriksa ini sudah mengulas batch ini."] },
          pesan: "Pemeriksa yang sama sudah pernah mencatat inspeksi pada batch ini.",
          nilai,
        };
      }
      if (e.code === "P2003") {
        return {
          sukses: false,
          pesan: "Batch panen tidak ditemukan.",
          nilai,
        };
      }
    }
    throw e;
  }

  revalidatePath("/");
  revalidatePath("/qc");
  revalidatePath(`/batch/${batchId}`);
  return {
    sukses: true,
    pesan: "Catatan inspeksi mutu berhasil disimpan.",
  };
}

export async function hapusQualityCheck(id: number, batchId: number) {
  const sesi = await bacaSesi();
  if (!sesi) {
    throw new Error("Tidak terautentikasi (401): Silakan masuk terlebih dahulu.");
  }

  if (!bolehKelolaQualityCheck(sesi.role)) {
    throw new Error(
      "Akses ditolak (403): Hanya peran QC atau ADMIN yang berwenang menghapus catatan inspeksi mutu."
    );
  }

  await prisma.qualityCheck.deleteMany({ where: { id, batchId } });
  revalidatePath("/qc");
  revalidatePath(`/batch/${batchId}`);
}
