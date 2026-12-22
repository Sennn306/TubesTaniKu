import crypto from "node:crypto";
import { NextRequest } from "next/server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  GradeMutu,
  Komoditas,
  Prisma,
  Role,
  type BatchPanen,
} from "../generated/prisma/client";
import {
  generateQCAgentKeyPair,
  tandatanganiBatchRecord,
} from "../src/lib/batchSigner";
import { enkripsiPayoutBatch } from "../src/lib/aeadCipher";

const { dbState, mockPrisma } = vi.hoisted(() => {
  const dbState = {
    batches: [] as BatchPanen[],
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

  const mockPrisma = {
    batchPanen: {
      findUnique: async (args: { where: { id: number } }) => {
        const found =
          dbState.batches.find((b) => b.id === args.where.id) ?? null;
        return found ? { ...found } : null;
      },
      update: async (args: {
        where: { id: number };
        data: Partial<BatchPanen>;
      }) => {
        const idx = dbState.batches.findIndex((b) => b.id === args.where.id);
        if (idx === -1) {
          throw new Prisma.PrismaClientKnownRequestError("Record not found", {
            code: "P2025",
            clientVersion: "7.10.1",
          });
        }
        const current = dbState.batches[idx];
        const updated: BatchPanen = {
          ...current,
          ...Object.fromEntries(
            Object.entries(args.data).filter(([, v]) => v !== undefined)
          ),
        };
        dbState.batches[idx] = updated;
        return { ...updated };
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

  return { dbState, mockPrisma };
});

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

import { PATCH as patchBatchById } from "../src/app/api/v1/batch-panen/[id]/route";

const TOKEN_ANI = "rahasia-tok-ani-001";
const TOKEN_BUDI = "rahasia-tok-budi-002";
const TOKEN_QC = "rahasia-tok-qc-003";
const TOKEN_ADMIN = "rahasia-tok-admin-004";

function buatReqPatch(
  id: string,
  opsi?: { body?: unknown; token?: string }
): NextRequest {
  const headers = new Headers();
  headers.set("content-type", "application/json");
  if (opsi?.token) {
    headers.set("cookie", `sesi=${opsi.token}`);
  }
  return new NextRequest(
    new URL(`/api/v1/batch-panen/${id}`, "http://localhost:3000"),
    {
      method: "PATCH",
      headers,
      body:
        opsi?.body !== undefined ? JSON.stringify(opsi.body) : undefined,
    }
  );
}

describe("PATCH /api/v1/batch-panen/[id] — A01 Anti-IDOR, RBAC, Zod & Logging", () => {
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
    dbState.batches = [];
    dbState.sessions.clear();

    const masaDepan = new Date(Date.now() + 3600_000);
    dbState.sessions.set(TOKEN_ANI, {
      id: TOKEN_ANI,
      userId: 7,
      expiresAt: masaDepan,
      user: {
        id: 7,
        email: "ani@contoh.test",
        name: "Ani Lestari (Petani Uji)",
        role: Role.PETANI,
      },
    });
    dbState.sessions.set(TOKEN_BUDI, {
      id: TOKEN_BUDI,
      userId: 8,
      expiresAt: masaDepan,
      user: {
        id: 8,
        email: "budi@contoh.test",
        name: "Budi Pratama (Petani Uji)",
        role: Role.PETANI,
      },
    });
    dbState.sessions.set(TOKEN_QC, {
      id: TOKEN_QC,
      userId: 2,
      expiresAt: masaDepan,
      user: {
        id: 2,
        email: "qc@uji.local",
        name: "Rina Kartika (Petugas QC)",
        role: Role.QC,
      },
    });
    dbState.sessions.set(TOKEN_ADMIN, {
      id: TOKEN_ADMIN,
      userId: 3,
      expiresAt: masaDepan,
      user: {
        id: 3,
        email: "admin@uji.local",
        name: "Damar Pratama (Admin Micro-Hub)",
        role: Role.ADMIN,
      },
    });

    const sig = tandatanganiBatchRecord({
      farmerName: "Ani Lestari",
      commodityName: Komoditas.Cabai_Merah,
      weightKg: 180,
      grade: GradeMutu.GRADE_A,
      isOrganic: true,
      pemilikId: 7,
    });
    const encryptedFarmerPayout = enkripsiPayoutBatch(
      "BRI-SIMULASI 0011-01-000111-50-1 a.n. Ani Lestari",
      7,
      7
    );

    dbState.batches.push({
      id: 7,
      farmerName: "Ani Lestari",
      commodityName: Komoditas.Cabai_Merah,
      weightKg: 180,
      grade: GradeMutu.GRADE_A,
      isOrganic: true,
      pemilikId: 7,
      signature: sig.signature,
      keyId: sig.keyId,
      encryptedFarmerPayout,
      createdAt: new Date(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(() => {
    process.env = envAsli;
  });

  it("menolak permintaan tanpa sesi dengan 401 dan mencatat akses_ditolak", async () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = await patchBatchById(
      buatReqPatch("7", { body: { weightKg: 999 } }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json"
    );
    expect(dbState.batches[0].weightKg).toBe(180);

    expect(spyWarn).toHaveBeenCalledTimes(1);
    const baris = String(spyWarn.mock.calls[0]?.[0]);
    expect(baris).not.toMatch(/[\r\n]/);
    const log = JSON.parse(baris) as {
      jenis: string;
      data: Record<string, unknown>;
    };
    expect(log.jenis).toBe("akses_ditolak");
    expect(log.data.alasan).toBe("tanpa_sesi");
    expect(log.data.status).toBe(401);
  });

  it("menolak peran QC dengan 403 dan mencatat akses_ditolak dengan email tersamarkan", async () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const res = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_QC, body: { weightKg: 999 } }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(res.status).toBe(403);
    expect(dbState.batches[0].weightKg).toBe(180);

    const baris = String(spyWarn.mock.calls[0]?.[0]);
    expect(baris).not.toContain(TOKEN_QC);
    expect(baris).not.toContain("qc@uji.local");
    const log = JSON.parse(baris) as {
      jenis: string;
      data: Record<string, unknown>;
    };
    expect(log.jenis).toBe("akses_ditolak");
    expect(log.data.alasan).toBe("peran_tidak_berwenang");
    expect(log.data.email).toBe("q***@uji.local");
  });

  it("menolak PETANI lain (Budi) pada batch milik Ani dengan 404 identik dan mencatat akses_ditolak", async () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const idorRes = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_BUDI, body: { weightKg: 999 } }),
      { params: Promise.resolve({ id: "7" }) }
    );
    const missingRes = await patchBatchById(
      buatReqPatch("999", { token: TOKEN_BUDI, body: { weightKg: 999 } }),
      { params: Promise.resolve({ id: "999" }) }
    );

    expect(idorRes.status).toBe(404);
    expect(missingRes.status).toBe(404);

    const idorBody = (await idorRes.json()) as {
      type: string;
      title: string;
      status: number;
      detail: string;
    };
    const missingBody = (await missingRes.json()) as {
      type: string;
      title: string;
      status: number;
      detail: string;
    };
    expect(idorBody.type).toBe(missingBody.type);
    expect(idorBody.title).toBe(missingBody.title);
    expect(idorBody.status).toBe(missingBody.status);
    expect(idorBody.detail).toBe(
      "Batch panen dengan ID 7 tidak ditemukan."
    );
    expect(dbState.batches[0].weightKg).toBe(180);

    expect(spyWarn).toHaveBeenCalledTimes(1);
    const baris = String(spyWarn.mock.calls[0]?.[0]);
    expect(baris).not.toContain(TOKEN_BUDI);
    expect(baris).not.toContain("budi@contoh.test");
    expect(baris).not.toMatch(/[\r\n]/);
    const log = JSON.parse(baris) as {
      jenis: string;
      data: Record<string, unknown>;
    };
    expect(log.jenis).toBe("akses_ditolak");
    expect(log.data.alasan).toBe("bukan_pemilik");
    expect(log.data.email).toBe("b***@contoh.test");
    expect(log.data.batchId).toBe(7);
  });

  it("menolak body tidak valid (negatif dan kosong) dengan 422", async () => {
    const resNegatif = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_ANI, body: { weightKg: -10 } }),
      { params: Promise.resolve({ id: "7" }) }
    );
    const resKosong = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_ANI, body: {} }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(resNegatif.status).toBe(422);
    expect(resKosong.status).toBe(422);
    expect(dbState.batches[0].weightKg).toBe(180);
  });

  it("menolak parameter ID tidak valid dengan 400", async () => {
    const res = await patchBatchById(
      buatReqPatch("abc", { token: TOKEN_ANI, body: { weightKg: 185 } }),
      { params: Promise.resolve({ id: "abc" }) }
    );

    expect(res.status).toBe(400);
  });

  it("mengizinkan pemilik sah (Ani) memperbarui batch dengan 200 dan tanda tangan Ed25519 tetap valid", async () => {
    const res = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_ANI, body: { weightKg: 185 } }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.weightKg).toBe(185);
    expect(json.data.signatureVerified).toBe(true);
    expect(dbState.batches[0].weightKg).toBe(185);
  });

  it("mengizinkan ADMIN memperbarui batch milik Ani dengan 200 dan tanda tangan Ed25519 tetap valid", async () => {
    const res = await patchBatchById(
      buatReqPatch("7", { token: TOKEN_ADMIN, body: { weightKg: 190 } }),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.weightKg).toBe(190);
    expect(json.data.signatureVerified).toBe(true);
    expect(dbState.batches[0].weightKg).toBe(190);
  });
});
