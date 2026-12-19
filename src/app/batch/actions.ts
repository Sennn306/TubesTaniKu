"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, Komoditas } from "../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { skemaBatchPanen } from "@/lib/skema";
import { bacaSesi } from "@/lib/sesi";
import { bolehMutasiBatch, bolehTambahBatch } from "@/lib/rbac";
import { tandatanganiBatchRecord } from "@/lib/batchSigner";
import { enkripsiPayoutBatch } from "@/lib/aeadCipher";
import type { StatusForm } from "@/lib/status-form";

export async function simpanBatchPanen(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await bacaSesi();
  if (!sesi) {
    return { pesan: "Silakan masuk terlebih dahulu." };
  }

  if (!bolehTambahBatch(sesi.role)) {
    return {
      pesan:
        "Akses ditolak (403): Hanya peran PETANI atau ADMIN yang diizinkan menambah batch panen.",
    };
  }

  const mentah = Object.fromEntries(formData);
  const hasil = skemaBatchPanen.safeParse(mentah);

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian formulir.",
    };
  }

  const { farmerName, commodityName, weightKg, grade, isOrganic, farmerPayout } =
    hasil.data;
  const commodityEnum = commodityName.replace(/ /g, "_") as Komoditas;

  let batchBaruId: number;

  try {
    const tandaTangan = tandatanganiBatchRecord({
      farmerName,
      commodityName: commodityEnum,
      weightKg,
      grade,
      isOrganic,
      pemilikId: sesi.userId,
    });

    const batchBaru = await prisma.$transaction(async (tx) => {
      const created = await tx.batchPanen.create({
        data: {
          farmerName,
          commodityName: commodityEnum,
          weightKg,
          grade,
          isOrganic,
          pemilikId: sesi.userId,
          signature: tandaTangan.signature,
          keyId: tandaTangan.keyId,
        },
      });

      if (farmerPayout) {
        const encryptedFarmerPayout = enkripsiPayoutBatch(
          farmerPayout,
          created.id,
          created.pemilikId
        );
        return tx.batchPanen.update({
          where: { id: created.id },
          data: { encryptedFarmerPayout },
        });
      }

      return created;
    });

    batchBaruId = batchBaru.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return {
        galat: { farmerName: ["Petani sudah mendaftarkan komoditas ini."] },
      };
    }
    throw e;
  }

  revalidatePath("/");
  revalidatePath(`/batch/${batchBaruId}`);
  redirect(`/batch/${batchBaruId}?status=created`);
}

export async function hapusBatchPanen(id: number) {
  const sesi = await bacaSesi();
  if (!sesi) {
    throw new Error("Tidak terautentikasi (401): Silakan masuk terlebih dahulu.");
  }

  const batch = await prisma.batchPanen.findUnique({
    where: { id },
    select: { id: true, pemilikId: true },
  });

  if (!batch) {
    throw new Error("Batch panen tidak ditemukan.");
  }

  if (!bolehMutasiBatch(sesi, batch.pemilikId)) {
    throw new Error(
      "Akses ditolak (403): Anda tidak memiliki izin untuk menghapus batch panen milik pengguna lain."
    );
  }

  await prisma.$transaction([
    prisma.qualityCheck.deleteMany({ where: { batchId: id } }),
    prisma.batchPanen.delete({ where: { id } }),
  ]);

  revalidatePath("/");
  revalidatePath(`/batch/${id}`);
  redirect("/?status=deleted");
}
