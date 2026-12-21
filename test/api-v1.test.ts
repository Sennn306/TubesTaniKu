import crypto from "node:crypto";
import { NextRequest } from "next/server";
import {
  describe,
  test,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  vi,
} from "vitest";
import {
  Prisma,
  Role,
  type BatchPanen,
  type QualityCheck,
} from "../generated/prisma/client";
import { generateQCAgentKeyPair } from "../src/lib/batchSigner";

// In-memory store untuk pengujian terisolasi seluruh Route Handlers /api/v1/*
const { dbState, mockTx } = vi.hoisted(() => {
  const dbState = {
    nextBatchId: 1,
    nextQcId: 1,
    batches: [] as BatchPanen[],
    qualityChecks: [] as QualityCheck[],
    sessions: new Map<
      string,
      {
        id: string;
        userId: number;
        expiresAt: Date;
        user: { id: number; email: string; name: string; role: Role };
      }
    >(),
  };

  const mockTx = {
    batchPanen: {
      findMany: async (args?: {
        where?: { commodityName?: BatchPanen["commodityName"] };
        skip?: number;
        take?: number;
      }) => {
        let rows = [...dbState.batches].sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        );
        if (args?.where?.commodityName) {
          rows = rows.filter(
            (r) => r.commodityName === args.where?.commodityName
          );
        }
        const start = args?.skip ?? 0;
        const end = args?.take !== undefined ? start + args.take : undefined;
        return rows.slice(start, end);
      },
      count: async (args?: {
        where?: { commodityName?: BatchPanen["commodityName"] };
      }) => {
        if (args?.where?.commodityName) {
          return dbState.batches.filter(
            (r) => r.commodityName === args.where?.commodityName
          ).length;
        }
        return dbState.batches.length;
      },
      findUnique: async (args: {
        where: { id: number };
        include?: { qualityChecks?: unknown };
      }) => {
        const found =
          dbState.batches.find((b) => b.id === args.where.id) ?? null;
        if (!found) return null;
        if (args.include?.qualityChecks) {
          const qcs = dbState.qualityChecks
            .filter((q) => q.batchId === found.id)
            .sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime());
          return { ...found, qualityChecks: qcs };
        }
        return { ...found };
      },
      create: async (args: {
        data: Omit<BatchPanen, "id" | "createdAt" | "encryptedFarmerPayout"> & {
          encryptedFarmerPayout?: string | null;
        };
      }) => {
        const duplicate = dbState.batches.some(
          (b) =>
            b.farmerName === args.data.farmerName &&
            b.commodityName === args.data.commodityName
        );
        if (duplicate) {
          throw buatPrismaError("P2002", "Unique constraint failed");
        }
        const created: BatchPanen = {
          id: dbState.nextBatchId++,
          farmerName: args.data.farmerName,
          commodityName: args.data.commodityName,
          weightKg: args.data.weightKg,
          grade: args.data.grade,
          isOrganic: args.data.isOrganic,
          pemilikId: args.data.pemilikId ?? null,
          signature: args.data.signature,
          keyId: args.data.keyId,
          encryptedFarmerPayout: args.data.encryptedFarmerPayout ?? null,
          createdAt: new Date(),
        };
        dbState.batches.push(created);
        return { ...created };
      },
      update: async (args: {
        where: { id: number };
        data: Partial<BatchPanen>;
      }) => {
        const idx = dbState.batches.findIndex((b) => b.id === args.where.id);
        if (idx === -1) {
          throw buatPrismaError("P2025", "Record not found");
        }
        const current = dbState.batches[idx];
        const candidateName = args.data.farmerName ?? current.farmerName;
        const candidateCommodity =
          args.data.commodityName ?? current.commodityName;
        const duplicate = dbState.batches.some(
          (b) =>
            b.id !== current.id &&
            b.farmerName === candidateName &&
            b.commodityName === candidateCommodity
        );
        if (duplicate) {
          throw buatPrismaError("P2002", "Unique constraint failed");
        }
        const updated: BatchPanen = {
          ...current,
          ...Object.fromEntries(
            Object.entries(args.data).filter(([, v]) => v !== undefined)
          ),
        };
        dbState.batches[idx] = updated;
        return { ...updated };
      },
      delete: async (args: { where: { id: number } }) => {
        const idx = dbState.batches.findIndex((b) => b.id === args.where.id);
        if (idx === -1) {
          throw buatPrismaError("P2025", "Record not found");
        }
        const hasQc = dbState.qualityChecks.some(
          (q) => q.batchId === args.where.id
        );
        if (hasQc) {
          throw buatPrismaError("P2003", "Foreign key constraint failed");
        }
        const [removed] = dbState.batches.splice(idx, 1);
        return removed;
      },
    },
    qualityCheck: {
      findMany: async (args?: { skip?: number; take?: number }) => {
        const rows = [...dbState.qualityChecks].sort(
          (a, b) => b.checkedAt.getTime() - a.checkedAt.getTime()
        );
        const start = args?.skip ?? 0;
        const end = args?.take !== undefined ? start + args.take : undefined;
        return rows.slice(start, end);
      },
      count: async () => dbState.qualityChecks.length,
      create: async (args: {
        data: Omit<QualityCheck, "id" | "checkedAt">;
      }) => {
        const batchExists = dbState.batches.some(
          (b) => b.id === args.data.batchId
        );
        if (!batchExists) {
          throw buatPrismaError("P2003", "Foreign key constraint failed");
        }
        const duplicate = dbState.qualityChecks.some(
          (q) =>
            q.batchId === args.data.batchId &&
            q.inspectorName === args.data.inspectorName
        );
        if (duplicate) {
          throw buatPrismaError("P2002", "Unique constraint failed");
        }
        const created: QualityCheck = {
          id: dbState.nextQcId++,
          batchId: args.data.batchId,
          inspectorName: args.data.inspectorName,
          score: args.data.score,
          notes: args.data.notes,
          checkedAt: new Date(),
        };
        dbState.qualityChecks.push(created);
        return { ...created };
      },
    },
    session: {
      findUnique: async (args: { where: { id: string } }) => {
        return dbState.sessions.get(args.where.id) ?? null;
      },
      deleteMany: async (args: { where: { id: string } }) => {
        dbState.sessions.delete(args.where.id);
        return { count: 1 };
      },
    },
  };

  return { dbState, mockTx };
});

function buatPrismaError(code: "P2002" | "P2003" | "P2025", message: string) {
  return new Prisma.PrismaClientKnownRequestError(message, {
    code,
    clientVersion: "7.10.1",
  });
}

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ...mockTx,
    $transaction: async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
      }
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      throw new Error("Unsupported transaction argument");
    },
  },
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));


import {
  GET as listBatchPanen,
  POST as createBatchPanen,
} from "../src/app/api/v1/batch-panen/route";
import {
  GET as getBatchById,
  PATCH as patchBatchById,
  DELETE as deleteBatchById,
} from "../src/app/api/v1/batch-panen/[id]/route";
import {
  GET as listBatchQualityChecks,
  POST as createBatchQualityCheck,
} from "../src/app/api/v1/batch-panen/[id]/quality-checks/route";
import {
  GET as listAllQualityChecks,
  POST as createQualityCheckGlobal,
} from "../src/app/api/v1/quality-checks/route";

const TOKEN_PETANI_1 = "tok-petani-1";
const TOKEN_PETANI_2 = "tok-petani-2";
const TOKEN_QC = "tok-qc-1";
const TOKEN_ADMIN = "tok-admin-1";

function buatReq(
  url: string,
  opsi?: { method?: string; body?: unknown; rawBody?: string; token?: string }
): NextRequest {
  const headers = new Headers();
  if (opsi?.body !== undefined || opsi?.rawBody !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (opsi?.token) {
    headers.set("cookie", `sesi=${opsi.token}`);
  }
  return new NextRequest(new URL(url, "http://localhost:3000"), {
    method: opsi?.method ?? "GET",
    headers,
    body:
      opsi?.rawBody !== undefined
        ? opsi.rawBody
        : opsi?.body !== undefined
          ? JSON.stringify(opsi.body)
          : undefined,
  });
}

describe("REST API /api/v1/* — RBAC, Anti-IDOR, RFC 9457, Ed25519 & AES-256-GCM", () => {
  const envAsli = { ...process.env };

  beforeAll(() => {
    const kp = generateQCAgentKeyPair();
    process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
    process.env.ED25519_ACTIVE_KEY_ID = "ed25519-v1";
    process.env.ED25519_PRIVATE_KEY_PEM = kp.privateKey;
    process.env.ED25519_PUBLIC_KEY_PEM = kp.publicKey;
    process.env.ED25519_REVOKED_KEY_IDS = "";
  });

  beforeEach(() => {
    dbState.nextBatchId = 1;
    dbState.nextQcId = 1;
    dbState.batches = [];
    dbState.qualityChecks = [];
    dbState.sessions.clear();

    const masaDepan = new Date(Date.now() + 3600_000);
    dbState.sessions.set(TOKEN_PETANI_1, {
      id: TOKEN_PETANI_1,
      userId: 101,
      expiresAt: masaDepan,
      user: {
        id: 101,
        email: "petani@uji.local",
        name: "Budi Santoso",
        role: Role.PETANI,
      },
    });
    dbState.sessions.set(TOKEN_PETANI_2, {
      id: TOKEN_PETANI_2,
      userId: 102,
      expiresAt: masaDepan,
      user: {
        id: 102,
        email: "petani2@uji.local",
        name: "Siti Rahma",
        role: Role.PETANI,
      },
    });
    dbState.sessions.set(TOKEN_QC, {
      id: TOKEN_QC,
      userId: 201,
      expiresAt: masaDepan,
      user: {
        id: 201,
        email: "qc@uji.local",
        name: "Rina Kartika",
        role: Role.QC,
      },
    });
    dbState.sessions.set(TOKEN_ADMIN, {
      id: TOKEN_ADMIN,
      userId: 301,
      expiresAt: masaDepan,
      user: {
        id: 301,
        email: "admin@uji.local",
        name: "Damar Pratama",
        role: Role.ADMIN,
      },
    });
  });

  afterAll(() => {
    process.env = envAsli;
  });

  test("Endpoint 1 — POST & GET /api/v1/batch-panen: RBAC (401/403), validasi (422), tanda tangan Ed25519 & paginasi (201/200/400)", async () => {
    // Tanpa sesi -> 401 RFC 9457
    const unauthRes = await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Cabai Merah",
          weightKg: 80,
          grade: "GRADE_A",
        },
      })
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get("content-type")).toContain(
      "application/problem+json"
    );

    // Peran QC mencoba membuat BatchPanen -> 403 Forbidden
    const qcForbiddenRes = await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_QC,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Cabai Merah",
          weightKg: 80,
          grade: "GRADE_A",
        },
      })
    );
    expect(qcForbiddenRes.status).toBe(403);

    // Validasi gagal -> 422 Unprocessable Content
    const invalidRes = await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "A",
          commodityName: "Cabai Merah",
          weightKg: -5,
          grade: "GRADE_A",
        },
      })
    );
    expect(invalidRes.status).toBe(422);

    // Sukses dibuat oleh PETANI -> 201 Created + Ed25519 signatureVerified + AES-256-GCM encrypted payout
    const createdRes = await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Cabai Merah",
          weightKg: 125.5,
          grade: "GRADE_A",
          isOrganic: true,
          farmerPayout: "BRI-SIMULASI 0001-01-000101-50-1 a.n. Budi",
        },
      })
    );
    expect(createdRes.status).toBe(201);
    expect(createdRes.headers.get("Location")).toBe("/api/v1/batch-panen/1");
    const createdJson = await createdRes.json();
    expect(createdJson.data.signatureVerified).toBe(true);
    expect(createdJson.data.keyId).toBe("ed25519-v1");
    expect(createdJson.data.pemilikId).toBe(101);
    // Pastikan di DB tersimpan dalam bentuk terenkripsi (bukan plaintext)
    expect(dbState.batches[0].encryptedFarmerPayout).not.toContain(
      "BRI-SIMULASI"
    );

    // GET koleksi publik berhasil -> 200 OK tanpa membocorkan farmerPayout
    const listRes = await listBatchPanen(
      buatReq("/api/v1/batch-panen?halaman=1&batas=10&komoditas=Cabai%20Merah")
    );
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data).toHaveLength(1);
    expect(listJson.data[0].farmerPayout).toBeUndefined();
    expect(listJson.meta.total).toBe(1);

    // GET dengan parameter batas > 50 -> 400 Bad Request
    const badQueryRes = await listBatchPanen(
      buatReq("/api/v1/batch-panen?batas=500")
    );
    expect(badQueryRes.status).toBe(400);
  });

  test("Endpoint 2 — GET /api/v1/batch-panen/[id]: Dekripsi AES-256-GCM terproteksi RBAC & Anti-IDOR + 400/404", async () => {
    await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Tomat",
          weightKg: 90,
          grade: "GRADE_A",
          farmerPayout: "BRI-SIMULASI 9988-7766 a.n. Budi",
        },
      })
    );

    // Publik: boleh melihat detail & signatureVerified, tetapi TIDAK menerima farmerPayout
    const pubRes = await getBatchById(buatReq("/api/v1/batch-panen/1"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(pubRes.status).toBe(200);
    const pubJson = await pubRes.json();
    expect(pubJson.data.signatureVerified).toBe(true);
    expect(pubJson.data.farmerPayout).toBeUndefined();

    // Anti-IDOR: PETANI_2 (bukan pemilik) TIDAK boleh menerima farmerPayout milik PETANI_1
    const otherFarmerRes = await getBatchById(
      buatReq("/api/v1/batch-panen/1", { token: TOKEN_PETANI_2 }),
      { params: Promise.resolve({ id: "1" }) }
    );
    const otherFarmerJson = await otherFarmerRes.json();
    expect(otherFarmerJson.data.farmerPayout).toBeUndefined();

    // Pemilik (PETANI_1) & Petugas QC berhak melihat farmerPayout terdekripsi
    const ownerRes = await getBatchById(
      buatReq("/api/v1/batch-panen/1", { token: TOKEN_PETANI_1 }),
      { params: Promise.resolve({ id: "1" }) }
    );
    const ownerJson = await ownerRes.json();
    expect(ownerJson.data.farmerPayout).toBe("BRI-SIMULASI 9988-7766 a.n. Budi");

    const qcRes = await getBatchById(
      buatReq("/api/v1/batch-panen/1", { token: TOKEN_QC }),
      { params: Promise.resolve({ id: "1" }) }
    );
    const qcJson = await qcRes.json();
    expect(qcJson.data.farmerPayout).toBe("BRI-SIMULASI 9988-7766 a.n. Budi");

    // ID bukan angka -> 400; ID tidak ada -> 404
    const badIdRes = await getBatchById(buatReq("/api/v1/batch-panen/abc"), {
      params: Promise.resolve({ id: "abc" }),
    });
    expect(badIdRes.status).toBe(400);

    const notFoundRes = await getBatchById(buatReq("/api/v1/batch-panen/999"), {
      params: Promise.resolve({ id: "999" }),
    });
    expect(notFoundRes.status).toBe(404);
  });

  test("Endpoint 3 — PATCH /api/v1/batch-panen/[id]: Anti-IDOR (403), body kosong (422), dan re-signing Ed25519 (200)", async () => {
    await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Beras Organik",
          weightKg: 300,
          grade: "GRADE_A",
        },
      })
    );

    // Anti-IDOR: PETANI_2 mencoba mengubah batch milik PETANI_1 -> 403 Forbidden
    const idorRes = await patchBatchById(
      buatReq("/api/v1/batch-panen/1", {
        method: "PATCH",
        token: TOKEN_PETANI_2,
        body: { weightKg: 999 },
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(idorRes.status).toBe(403);

    // Body kosong {} -> 422 Unprocessable Content
    const emptyPatchRes = await patchBatchById(
      buatReq("/api/v1/batch-panen/1", {
        method: "PATCH",
        token: TOKEN_PETANI_1,
        body: {},
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(emptyPatchRes.status).toBe(422);

    // Pemilik sah mengubah berat -> 200 OK & tanda tangan Ed25519 diperbarui tetap valid
    const okPatchRes = await patchBatchById(
      buatReq("/api/v1/batch-panen/1", {
        method: "PATCH",
        token: TOKEN_PETANI_1,
        body: { weightKg: 350 },
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(okPatchRes.status).toBe(200);
    const okPatchJson = await okPatchRes.json();
    expect(okPatchJson.data.weightKg).toBe(350);
    expect(okPatchJson.data.signatureVerified).toBe(true);
  });

  test("Endpoint 4 & 5 — QualityCheck Sub-resource & Koleksi (/quality-checks): RBAC QC/ADMIN (401/403/201/200/409)", async () => {
    await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Cabai Merah",
          weightKg: 100,
          grade: "GRADE_A",
        },
      })
    );

    // PETANI dilarang membuat QualityCheck -> 403 Forbidden
    const farmerQcRes = await createBatchQualityCheck(
      buatReq("/api/v1/batch-panen/1/quality-checks", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          inspectorName: "Rina Kartika",
          score: 5,
          notes: "Cabai segar lolos uji mutu.",
        },
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(farmerQcRes.status).toBe(403);

    // Petugas QC berhasil mencatat lewat sub-resource -> 201 Created
    const qcCreateRes = await createBatchQualityCheck(
      buatReq("/api/v1/batch-panen/1/quality-checks", {
        method: "POST",
        token: TOKEN_QC,
        body: {
          inspectorName: "Rina Kartika",
          score: 5,
          notes: "Cabai segar lolos uji mutu.",
        },
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(qcCreateRes.status).toBe(201);

    // Duplikasi inspektur pada batch yang sama -> 409 Conflict
    const dupQcRes = await createQualityCheckGlobal(
      buatReq("/api/v1/quality-checks", {
        method: "POST",
        token: TOKEN_QC,
        body: {
          batchId: 1,
          inspectorName: "Rina Kartika",
          score: 4,
          notes: "Ulasan ganda harus ditolak.",
        },
      })
    );
    expect(dupQcRes.status).toBe(409);

    // Admin berhasil mencatat lewat endpoint koleksi /api/v1/quality-checks -> 201 Created
    const adminQcRes = await createQualityCheckGlobal(
      buatReq("/api/v1/quality-checks", {
        method: "POST",
        token: TOKEN_ADMIN,
        body: {
          batchId: 1,
          inspectorName: "Damar Supervisor",
          score: 4,
          notes: "Audit silang supervisor micro-hub.",
        },
      })
    );
    expect(adminQcRes.status).toBe(201);

    // GET sub-resource & GET koleksi /api/v1/quality-checks -> 200 OK (2 item)
    const subListRes = await listBatchQualityChecks(
      buatReq("/api/v1/batch-panen/1/quality-checks"),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(subListRes.status).toBe(200);
    expect((await subListRes.json()).data).toHaveLength(2);

    const globalListRes = await listAllQualityChecks(
      buatReq("/api/v1/quality-checks?halaman=1&batas=10")
    );
    expect(globalListRes.status).toBe(200);
    expect((await globalListRes.json()).meta.total).toBe(2);
  });

  test("Endpoint 6 — DELETE /api/v1/batch-panen/[id]: Anti-IDOR (403), proteksi relasi Restrict (409), dan hapus bersih (204)", async () => {
    // Batch 1 (milik PETANI_1, akan diberi QC) & Batch 2 (milik PETANI_1, tanpa QC)
    await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Cabai Merah",
          weightKg: 70,
          grade: "GRADE_A",
        },
      })
    );
    await createBatchPanen(
      buatReq("/api/v1/batch-panen", {
        method: "POST",
        token: TOKEN_PETANI_1,
        body: {
          farmerName: "Budi Santoso",
          commodityName: "Tomat",
          weightKg: 45,
          grade: "GRADE_B",
        },
      })
    );
    await createBatchQualityCheck(
      buatReq("/api/v1/batch-panen/1/quality-checks", {
        method: "POST",
        token: TOKEN_QC,
        body: {
          inspectorName: "Rina Kartika",
          score: 5,
          notes: "Sudah diinspeksi resmi.",
        },
      }),
      { params: Promise.resolve({ id: "1" }) }
    );

    // Anti-IDOR: PETANI_2 mencoba menghapus Batch 2 milik PETANI_1 -> 403 Forbidden
    const idorDelRes = await deleteBatchById(
      buatReq("/api/v1/batch-panen/2", {
        method: "DELETE",
        token: TOKEN_PETANI_2,
      }),
      { params: Promise.resolve({ id: "2" }) }
    );
    expect(idorDelRes.status).toBe(403);

    // Menghapus Batch 1 yang masih memiliki QualityCheck -> 409 Conflict
    const restrictRes = await deleteBatchById(
      buatReq("/api/v1/batch-panen/1", {
        method: "DELETE",
        token: TOKEN_PETANI_1,
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(restrictRes.status).toBe(409);

    // Menghapus Batch 2 tanpa relasi QualityCheck oleh pemilik sah -> 204 No Content
    const okDelRes = await deleteBatchById(
      buatReq("/api/v1/batch-panen/2", {
        method: "DELETE",
        token: TOKEN_PETANI_1,
      }),
      { params: Promise.resolve({ id: "2" }) }
    );
    expect(okDelRes.status).toBe(204);
  });
});
