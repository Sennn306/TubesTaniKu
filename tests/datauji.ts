import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = { id: "uji-a", peran: "PENGGUNA" };
export const B: Pengguna = { id: "uji-b", peran: "PENGGUNA" };
export const ADMIN: Pengguna = { id: "uji-admin", peran: "ADMIN" };

const akun = (p: Pengguna) => ({
  id: p.id,
  name: p.id,
  email: `${p.id}@contoh.test`,
  emailVerified: false,
  role: p.peran,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function buatDataUji() {
  await prisma.qualityCheck.deleteMany();
  await prisma.batchPanen.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.createMany({ data: [A, B, ADMIN].map(akun) });
  return prisma.batchPanen.create({
    data: {
      farmerName: "Petani Uji",
      commodityName: "Tomat",
      weightKg: 100,
      grade: "GRADE_A",
      isOrganic: true,
      pemilikId: A.id,
    },
  });
}
