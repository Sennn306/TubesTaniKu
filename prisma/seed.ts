import "dotenv/config";
import Module from "module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { dataBatchAwal, dataPenggunaAwal } from "./data-awal";

// Izinkan eksekusi modul bertanda "server-only" saat dijalankan langsung melalui CLI tsx
const internalModule = Module as unknown as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
};
const originalLoad = internalModule._load;
internalModule._load = function patchedLoad(
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request === "server-only") {
    return {};
  }
  return originalLoad.call(this, request, parent, isMain);
};

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const [{ hashKataSandi }, { tandatanganiBatchRecord }, { enkripsiPayoutBatch }] =
    await Promise.all([
      import("../src/lib/password"),
      import("../src/lib/batchSigner"),
      import("../src/lib/aeadCipher"),
    ]);

  const sandiAwal = process.env.SEED_DEFAULT_PASSWORD?.trim();
  if (!sandiAwal || sandiAwal.length < 8) {
    throw new Error(
      "SEED_DEFAULT_PASSWORD belum diatur di environment (minimal 8 karakter)."
    );
  }

  const petaPengguna = new Map<string, number>();

  for (const akun of dataPenggunaAwal) {
    const passwordHash = hashKataSandi(sandiAwal);
    const user = await prisma.user.upsert({
      where: { email: akun.email },
      update: {
        name: akun.name,
        role: akun.role,
        passwordHash,
      },
      create: {
        email: akun.email,
        name: akun.name,
        role: akun.role,
        passwordHash,
      },
    });
    petaPengguna.set(user.email, user.id);
  }

  const pemilikPetaniId = petaPengguna.get("petani@uji.local")!;

  for (const item of dataBatchAwal) {
    const { farmerPayout, ...dataBatch } = item;
    const tandaTangan = tandatanganiBatchRecord({
      ...dataBatch,
      pemilikId: pemilikPetaniId,
    });

    const batch = await prisma.batchPanen.upsert({
      where: {
        farmerName_commodityName: {
          farmerName: dataBatch.farmerName,
          commodityName: dataBatch.commodityName,
        },
      },
      update: {
        weightKg: dataBatch.weightKg,
        grade: dataBatch.grade,
        isOrganic: dataBatch.isOrganic,
        pemilikId: pemilikPetaniId,
        signature: tandaTangan.signature,
        keyId: tandaTangan.keyId,
      },
      create: {
        ...dataBatch,
        pemilikId: pemilikPetaniId,
        signature: tandaTangan.signature,
        keyId: tandaTangan.keyId,
      },
    });

    const encryptedFarmerPayout = enkripsiPayoutBatch(
      farmerPayout,
      batch.id,
      batch.pemilikId
    );

    await prisma.batchPanen.update({
      where: { id: batch.id },
      data: { encryptedFarmerPayout },
    });

    await prisma.qualityCheck.upsert({
      where: {
        batchId_inspectorName: {
          batchId: batch.id,
          inspectorName: "Rina Kartika (QC)",
        },
      },
      update: {},
      create: {
        batchId: batch.id,
        inspectorName: "Rina Kartika (QC)",
        score: 5,
        notes: "Kualitas komoditas sangat baik dan lolos uji standar micro-hub.",
      },
    });
  }

  console.log(
    "Seed Berhasil! 3 akun RBAC (@uji.local), BatchPanen bertanda tangan Ed25519, data payout AES-256-GCM, dan QualityCheck telah disiapkan."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
