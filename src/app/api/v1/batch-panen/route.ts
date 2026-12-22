import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "../../../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaSesiDariRequest } from "@/lib/sesi";
import { bolehTambahBatch } from "@/lib/rbac";
import { tandatanganiBatchRecord } from "@/lib/batchSigner";
import { enkripsiPayoutBatch } from "@/lib/aeadCipher";
import { serialisasiBatch } from "@/lib/api-serializer";
import {
  keKomoditasPrisma,
  skemaBatchPanenPost,
  skemaQueryBatchPanen,
} from "@/lib/skema-api";
import {
  bacaJsonAman,
  badRequestProblem,
  conflictProblem,
  forbiddenProblem,
  internalErrorProblem,
  unauthorizedProblem,
  validationProblem,
} from "@/lib/api-problem";

/**
 * GET /api/v1/batch-panen
 * Mengambil daftar koleksi BatchPanen dengan paginasi dan filter komoditas (akses publik).
 */
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const sp = request.nextUrl.searchParams;

  const parsedQuery = skemaQueryBatchPanen.safeParse({
    halaman: sp.get("halaman") ?? undefined,
    batas: sp.get("batas") ?? undefined,
    komoditas: sp.get("komoditas") ?? undefined,
    q: sp.get("q") ?? undefined,
  });

  if (!parsedQuery.success) {
    const flattened = z.flattenError(parsedQuery.error);
    return badRequestProblem(
      "Parameter kueri tidak valid.",
      instance,
      flattened.fieldErrors
    );
  }

  const { halaman, batas, komoditas, q } = parsedQuery.data;
  const where: Prisma.BatchPanenWhereInput = {
    ...(komoditas ? { commodityName: keKomoditasPrisma(komoditas) } : {}),
    ...(q ? { farmerName: { contains: q, mode: "insensitive" } } : {}),
  };

  try {
    const [items, total] = await prisma.$transaction([
      prisma.batchPanen.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (halaman - 1) * batas,
        take: batas,
      }),
      prisma.batchPanen.count({ where }),
    ]);

    return NextResponse.json(
      {
        data: items.map((item) => serialisasiBatch(item)),
        meta: {
          halaman,
          batas,
          total,
          totalHalaman: total === 0 ? 0 : Math.ceil(total / batas),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/v1/batch-panen error:", error);
    return internalErrorProblem(instance);
  }
}

/**
 * POST /api/v1/batch-panen
 * Membuat entitas BatchPanen baru (hanya peran PETANI atau ADMIN).
 * Menandatangani data dengan Ed25519 dan mengenkripsi farmerPayout dengan AES-256-GCM (fail-closed).
 */
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;

  const sesi = await bacaSesiDariRequest(request);
  if (!sesi) {
    return unauthorizedProblem(
      "Autentikasi sesi diperlukan untuk menambah batch panen.",
      instance
    );
  }

  if (!bolehTambahBatch(sesi.role)) {
    return forbiddenProblem(
      "Hanya pengguna dengan peran PETANI atau ADMIN yang diizinkan menambah batch panen.",
      instance
    );
  }

  const jsonResult = await bacaJsonAman(request, instance);
  if (!jsonResult.ok) {
    return jsonResult.response;
  }

  const parsedBody = skemaBatchPanenPost.safeParse(jsonResult.data);
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  const {
    farmerName,
    commodityName,
    weightKg,
    grade,
    isOrganic,
    farmerPayout,
  } = parsedBody.data;
  const commodityEnum = keKomoditasPrisma(commodityName);

  try {
    const tandaTangan = tandatanganiBatchRecord({
      farmerName,
      commodityName: commodityEnum,
      weightKg,
      grade,
      isOrganic,
      pemilikId: sesi.userId,
    });

    const created = await prisma.$transaction(async (tx) => {
      const awal = await tx.batchPanen.create({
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
          awal.id,
          awal.pemilikId
        );
        return tx.batchPanen.update({
          where: { id: awal.id },
          data: { encryptedFarmerPayout },
        });
      }

      return awal;
    });

    revalidateTag("batch-panen", "max");

    const lokasi = `${instance}/${created.id}`;
    return NextResponse.json(
      {
        data: serialisasiBatch(created, {
          farmerPayout: farmerPayout ?? null,
        }),
      },
      {
        status: 201,
        headers: {
          Location: lokasi,
        },
      }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return conflictProblem(
        "Batch panen dengan kombinasi petani dan komoditas tersebut sudah terdaftar.",
        instance
      );
    }
    console.error("POST /api/v1/batch-panen error:", error);
    return internalErrorProblem(instance);
  }
}
