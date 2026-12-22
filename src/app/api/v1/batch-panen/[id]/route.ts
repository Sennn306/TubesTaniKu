import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { Prisma } from "../../../../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaSesiDariRequest } from "@/lib/sesi";
import {
  bolehAksesDataSensitifBatch,
  bolehMutasiBatch,
  bolehTambahBatch,
} from "@/lib/rbac";
import { catatKejadian } from "@/lib/log-keamanan";
import { tandatanganiBatchRecord } from "@/lib/batchSigner";
import { dekripsiPayoutBatch, enkripsiPayoutBatch } from "@/lib/aeadCipher";
import { keKomoditasPrisma, skemaBatchPanenPatch } from "@/lib/skema-api";
import { serialisasiBatch } from "@/lib/api-serializer";
import {
  bacaIdParam,
  bacaJsonAman,
  conflictProblem,
  forbiddenProblem,
  internalErrorProblem,
  notFoundProblem,
  unauthorizedProblem,
  validationProblem,
} from "@/lib/api-problem";

type RouteContext = {
  params: Promise<{ id: string }>;
};

/**
 * GET /api/v1/batch-panen/[id]
 * Mengambil detail satu BatchPanen beserta status verifikasi Ed25519.
 * Data sensitif `farmerPayout` hanya didekripsi (AES-256-GCM fail-closed) jika pemanggil berhak.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;

  const idResult = bacaIdParam(rawId, instance);
  if (!idResult.ok) return idResult.response;

  try {
    const batch = await prisma.batchPanen.findUnique({
      where: { id: idResult.id },
    });

    if (!batch) {
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    const sesi = await bacaSesiDariRequest(request);
    let farmerPayout: string | null = null;

    if (
      batch.encryptedFarmerPayout &&
      bolehAksesDataSensitifBatch(sesi, batch.pemilikId)
    ) {
      // Fail-closed: jika tag, AAD (batchId/pemilikId), atau kunci tidak valid, dekripsi melempar error -> 500
      farmerPayout = dekripsiPayoutBatch(
        batch.encryptedFarmerPayout,
        batch.id,
        batch.pemilikId
      );
    }

    return NextResponse.json(
      { data: serialisasiBatch(batch, { farmerPayout }) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/v1/batch-panen/[id] error:", error);
    return internalErrorProblem(instance);
  }
}

/**
 * PATCH /api/v1/batch-panen/[id]
 * Memperbarui sebagian field BatchPanen (wajib login, RBAC PETANI pemilik / ADMIN, anti-IDOR).
 * Menandatangani ulang payload Ed25519 dan mengenkripsi ulang farmerPayout bila diubah.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;

  const idResult = bacaIdParam(rawId, instance);
  if (!idResult.ok) return idResult.response;

  const sesi = await bacaSesiDariRequest(request);
  if (!sesi) {
    catatKejadian("akses_ditolak", {
      rute: instance,
      metode: "PATCH",
      status: 401,
      alasan: "tanpa_sesi",
      batchId: idResult.id,
    });
    return unauthorizedProblem(
      "Autentikasi sesi diperlukan untuk memperbarui batch panen.",
      instance
    );
  }

  if (!bolehTambahBatch(sesi.role)) {
    catatKejadian("akses_ditolak", {
      rute: instance,
      metode: "PATCH",
      status: 403,
      alasan: "peran_tidak_berwenang",
      userId: sesi.userId,
      role: sesi.role,
      email: sesi.email,
      batchId: idResult.id,
    });
    return forbiddenProblem(
      "Anda tidak memiliki hak akses untuk mengubah batch panen ini.",
      instance
    );
  }

  const jsonResult = await bacaJsonAman(request, instance);
  if (!jsonResult.ok) return jsonResult.response;

  const parsedBody = skemaBatchPanenPatch.safeParse(jsonResult.data);
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  try {
    const existing = await prisma.batchPanen.findUnique({
      where: { id: idResult.id },
    });

    if (!existing) {
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    if (!bolehMutasiBatch(sesi, existing.pemilikId)) {
      catatKejadian("akses_ditolak", {
        rute: instance,
        metode: "PATCH",
        status: 404,
        alasan: "bukan_pemilik",
        userId: sesi.userId,
        role: sesi.role,
        email: sesi.email,
        batchId: idResult.id,
      });
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    const { commodityName, farmerPayout, ...rest } = parsedBody.data;
    const nextFarmerName = rest.farmerName ?? existing.farmerName;
    const nextCommodity =
      commodityName !== undefined
        ? keKomoditasPrisma(commodityName)
        : existing.commodityName;
    const nextWeightKg = rest.weightKg ?? existing.weightKg;
    const nextGrade = rest.grade ?? existing.grade;
    const nextIsOrganic = rest.isOrganic ?? existing.isOrganic;

    const tandaTanganBaru = tandatanganiBatchRecord({
      farmerName: nextFarmerName,
      commodityName: nextCommodity,
      weightKg: nextWeightKg,
      grade: nextGrade,
      isOrganic: nextIsOrganic,
      pemilikId: existing.pemilikId,
    });

    let nextEncryptedPayout = existing.encryptedFarmerPayout;
    if (farmerPayout !== undefined) {
      nextEncryptedPayout =
        farmerPayout === null
          ? null
          : enkripsiPayoutBatch(farmerPayout, existing.id, existing.pemilikId);
    }

    const updated = await prisma.batchPanen.update({
      where: { id: idResult.id },
      data: {
        ...rest,
        ...(commodityName !== undefined ? { commodityName: nextCommodity } : {}),
        signature: tandaTanganBaru.signature,
        keyId: tandaTanganBaru.keyId,
        encryptedFarmerPayout: nextEncryptedPayout,
      },
    });

    let decryptedPayout: string | null = null;
    if (
      updated.encryptedFarmerPayout &&
      bolehAksesDataSensitifBatch(sesi, updated.pemilikId)
    ) {
      decryptedPayout = dekripsiPayoutBatch(
        updated.encryptedFarmerPayout,
        updated.id,
        updated.pemilikId
      );
    }

    return NextResponse.json(
      { data: serialisasiBatch(updated, { farmerPayout: decryptedPayout }) },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return notFoundProblem(
          `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
          instance
        );
      }
      if (error.code === "P2002") {
        return conflictProblem(
          "Batch panen dengan kombinasi petani dan komoditas tersebut sudah terdaftar.",
          instance
        );
      }
    }
    console.error("PATCH /api/v1/batch-panen/[id] error:", error);
    return internalErrorProblem(instance);
  }
}

/**
 * DELETE /api/v1/batch-panen/[id]
 * Menghapus BatchPanen (wajib login, RBAC PETANI pemilik / ADMIN, anti-IDOR).
 * Ditolak dengan 409 Conflict jika masih memiliki relasi QualityCheck (onDelete: Restrict).
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;

  const idResult = bacaIdParam(rawId, instance);
  if (!idResult.ok) return idResult.response;

  const sesi = await bacaSesiDariRequest(request);
  if (!sesi) {
    return unauthorizedProblem(
      "Autentikasi sesi diperlukan untuk menghapus batch panen.",
      instance
    );
  }

  try {
    const existing = await prisma.batchPanen.findUnique({
      where: { id: idResult.id },
      select: { id: true, pemilikId: true },
    });

    if (!existing) {
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    if (!bolehMutasiBatch(sesi, existing.pemilikId)) {
      return forbiddenProblem(
        "Anda tidak memiliki hak akses untuk menghapus batch panen ini.",
        instance
      );
    }

    await prisma.batchPanen.delete({
      where: { id: idResult.id },
    });

    revalidateTag("batch-panen", "max");

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return notFoundProblem(
          `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
          instance
        );
      }
      if (error.code === "P2003") {
        return conflictProblem(
          "Batch panen tidak dapat dihapus karena masih memiliki catatan QualityCheck terkait.",
          instance
        );
      }
    }
    console.error("DELETE /api/v1/batch-panen/[id] error:", error);
    return internalErrorProblem(instance);
  }
}
