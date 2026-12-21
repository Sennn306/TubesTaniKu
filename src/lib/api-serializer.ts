import "server-only";
import type { BatchPanen, QualityCheck } from "../../generated/prisma/client";
import { verifikasiBatchRecord } from "@/lib/batchSigner";
import { dariKomoditasPrisma } from "@/lib/skema-api";

export function serialisasiBatch(
  batch: BatchPanen,
  opsi?: { farmerPayout?: string | null }
) {
  const signatureVerified = verifikasiBatchRecord(batch);

  return {
    id: batch.id,
    farmerName: batch.farmerName,
    commodityName: dariKomoditasPrisma(batch.commodityName),
    weightKg: batch.weightKg,
    grade: batch.grade,
    isOrganic: batch.isOrganic,
    pemilikId: batch.pemilikId,
    keyId: batch.keyId,
    signatureVerified,
    ...(opsi?.farmerPayout !== undefined && opsi.farmerPayout !== null
      ? { farmerPayout: opsi.farmerPayout }
      : {}),
    createdAt: batch.createdAt.toISOString(),
  };
}

export function serialisasiQualityCheck(qc: QualityCheck) {
  return {
    id: qc.id,
    batchId: qc.batchId,
    inspectorName: qc.inspectorName,
    score: qc.score,
    notes: qc.notes,
    checkedAt: qc.checkedAt.toISOString(),
  };
}
