import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "../../../../../../../generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bacaSesiDariRequest } from "@/lib/sesi";
import { bolehKelolaQualityCheck } from "@/lib/rbac";
import { skemaQualityCheckSubResourcePost } from "@/lib/skema-api";
import { serialisasiQualityCheck } from "@/lib/api-serializer";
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
 * GET /api/v1/batch-panen/[id]/quality-checks
 * Mengambil seluruh riwayat QualityCheck untuk satu BatchPanen.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;

  const idResult = bacaIdParam(rawId, instance);
  if (!idResult.ok) return idResult.response;

  try {
    const batch = await prisma.batchPanen.findUnique({
      where: { id: idResult.id },
      include: {
        qualityChecks: {
          orderBy: { checkedAt: "desc" },
        },
      },
    });

    if (!batch) {
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    return NextResponse.json(
      {
        data: batch.qualityChecks.map(serialisasiQualityCheck),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "GET /api/v1/batch-panen/[id]/quality-checks error:",
      error
    );
    return internalErrorProblem(instance);
  }
}

/**
 * POST /api/v1/batch-panen/[id]/quality-checks
 * Menambahkan catatan QualityCheck pada suatu BatchPanen (hanya peran QC atau ADMIN).
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const instance = request.nextUrl.pathname;
  const { id: rawId } = await context.params;

  const idResult = bacaIdParam(rawId, instance);
  if (!idResult.ok) return idResult.response;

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

  const parsedBody = skemaQualityCheckSubResourcePost.safeParse(
    jsonResult.data
  );
  if (!parsedBody.success) {
    return validationProblem(parsedBody.error, instance);
  }

  try {
    const batch = await prisma.batchPanen.findUnique({
      where: { id: idResult.id },
      select: { id: true },
    });

    if (!batch) {
      return notFoundProblem(
        `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
        instance
      );
    }

    const created = await prisma.qualityCheck.create({
      data: {
        batchId: idResult.id,
        ...parsedBody.data,
      },
    });

    return NextResponse.json(
      { data: serialisasiQualityCheck(created) },
      {
        status: 201,
        headers: {
          Location: `/api/v1/batch-panen/${idResult.id}/quality-checks`,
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
          `Batch panen dengan ID ${idResult.id} tidak ditemukan.`,
          instance
        );
      }
    }
    console.error(
      "POST /api/v1/batch-panen/[id]/quality-checks error:",
      error
    );
    return internalErrorProblem(instance);
  }
}
