import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "../../../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaSesiDariRequest } from "@/lib/sesi";
import { bolehKelolaQualityCheck } from "@/lib/rbac";
import { skemaQualityCheckPost, skemaQueryPaginasi } from "@/lib/skema-api";
import { serialisasiQualityCheck } from "@/lib/api-serializer";
import {
  bacaJsonAman,
  badRequestProblem,
  conflictProblem,
  forbiddenProblem,
  internalErrorProblem,
  notFoundProblem,
  unauthorizedProblem,
  validationProblem,
} from "@/lib/api-problem";

/**
 * GET /api/v1/quality-checks
 * Mengambil daftar riwayat QualityCheck lintas batch dengan paginasi.
 */
export async function GET(request: NextRequest) {
  const instance = request.nextUrl.pathname;
  const sp = request.nextUrl.searchParams;

  const parsedQuery = skemaQueryPaginasi.safeParse({
    halaman: sp.get("halaman") ?? undefined,
    batas: sp.get("batas") ?? undefined,
  });

  if (!parsedQuery.success) {
    const flattened = z.flattenError(parsedQuery.error);
    return badRequestProblem(
      "Parameter kueri tidak valid.",
      instance,
      flattened.fieldErrors
    );
  }

  const { halaman, batas } = parsedQuery.data;

  try {
    const [items, total] = await prisma.$transaction([
      prisma.qualityCheck.findMany({
        orderBy: { checkedAt: "desc" },
        skip: (halaman - 1) * batas,
        take: batas,
      }),
      prisma.qualityCheck.count(),
    ]);

    return NextResponse.json(
      {
        data: items.map(serialisasiQualityCheck),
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
    console.error("GET /api/v1/quality-checks error:", error);
    return internalErrorProblem(instance);
  }
}

/**
 * POST /api/v1/quality-checks
 * Mencatat QualityCheck baru (wajib login dengan peran QC atau ADMIN).
 */
export async function POST(request: NextRequest) {
  const instance = request.nextUrl.pathname;

  const sesi = await bacaSesiDariRequest(request);
  if (!sesi) {
    return unauthorizedProblem(
      "Autentikasi sesi diperlukan untuk mencatat inspeksi mutu.",
      instance
    );
  }

  if (!bolehKelolaQualityCheck(sesi.role)) {
    return forbiddenProblem(
      "Hanya petugas dengan peran QC atau ADMIN yang berwenang mencatat inspeksi mutu.",
      instance
    );
  }

  const jsonResult = await bacaJsonAman(request, instance);
  if (!jsonResult.ok) return jsonResult.response;

  const parsedBody = skemaQualityCheckPost.safeParse(jsonResult.data);
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  const { batchId, inspectorName, score, notes } = parsedBody.data;

  try {
    const batch = await prisma.batchPanen.findUnique({
      where: { id: batchId },
      select: { id: true },
    });

    if (!batch) {
      return notFoundProblem(
        `Batch panen dengan ID ${batchId} tidak ditemukan.`,
        instance
      );
    }

    const created = await prisma.qualityCheck.create({
      data: {
        batchId,
        inspectorName,
        score,
        notes,
      },
    });

    return NextResponse.json(
      { data: serialisasiQualityCheck(created) },
      {
        status: 201,
        headers: {
          Location: `/api/v1/batch-panen/${batchId}/quality-checks`,
        },
      }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return conflictProblem(
          "Pemeriksa ini sudah mencatat inspeksi mutu untuk batch panen tersebut.",
          instance
        );
      }
      if (error.code === "P2003") {
        return notFoundProblem(
          `Batch panen dengan ID ${batchId} tidak ditemukan.`,
          instance
        );
      }
    }
    console.error("POST /api/v1/quality-checks error:", error);
    return internalErrorProblem(instance);
  }
}
