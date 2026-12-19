"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { skemaQualityCheck } from "@/lib/skema";
import { bacaSesi } from "@/lib/sesi";
import { bolehKelolaQualityCheck } from "@/lib/rbac";
import type { StatusForm } from "@/lib/status-form";

export async function tambahQualityCheck(
  batchId: number,
  _prev: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await bacaSesi();
  if (!sesi) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }

  if (!bolehKelolaQualityCheck(sesi.role)) {
    return {
      pesan:
        "Akses ditolak (403): Hanya peran QC atau ADMIN yang berwenang mencatat inspeksi mutu.",
    };
  }

  const mentah = Object.fromEntries(formData);
  const hasil = skemaQualityCheck.safeParse(mentah);

  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  try {
    await prisma.qualityCheck.create({
      data: { ...hasil.data, batchId },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") {
        return {
          galat: { inspectorName: ["Pemeriksa ini sudah mengulas batch ini."] },
        };
      }
      if (e.code === "P2003") {
        return { pesan: "Batch panen tidak ditemukan." };
      }
    }
    throw e;
  }

  revalidatePath(`/batch/${batchId}`);
  return { pesan: "Inspeksi mutu tersimpan." };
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
  revalidatePath(`/batch/${batchId}`);
}
