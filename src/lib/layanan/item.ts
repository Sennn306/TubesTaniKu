import "server-only";
import { prisma } from "@/lib/prisma";
import { cakupanItem, type Pengguna } from "@/lib/otorisasi";
import type { MasukanBatchPanen } from "@/lib/skema";
import type { Komoditas } from "../../../generated/prisma/client";

export function daftarItemMilik(p: Pengguna) {
  return prisma.batchPanen.findMany({
    where: cakupanItem(p),
    select: {
      id: true,
      farmerName: true,
      commodityName: true,
      weightKg: true,
      grade: true,
      isOrganic: true,
    },
    orderBy: { id: "desc" },
  });
}

export async function hapusItemMilik(p: Pengguna, id: number) {
  const hasil = await prisma.batchPanen.deleteMany({
    where: { id, ...cakupanItem(p) },
  });
  return hasil.count > 0; // false: tidak ada, atau bukan milik p
}

export function buatItemMilik(p: Pengguna, data: MasukanBatchPanen) {
  // pemilikId selalu dari sesi, tidak pernah dari formulir
  return prisma.batchPanen.create({
    data: {
      ...data,
      commodityName: data.commodityName.replace(" ", "_") as Komoditas,
      pemilikId: p.id,
    },
  });
}
