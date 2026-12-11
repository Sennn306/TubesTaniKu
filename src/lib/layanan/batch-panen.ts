import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

/**
 * Mengambil seluruh daftar BatchPanen untuk halaman katalog publik dengan Next.js Cache Components.
 */
export async function daftarBatchPanenPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("batch-panen");

  const items = await prisma.batchPanen.findMany({
    orderBy: { id: "asc" },
  });

  return {
    items,
    diambilPada: new Date().toISOString(),
  };
}
