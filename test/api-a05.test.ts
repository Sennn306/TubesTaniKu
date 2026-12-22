import crypto from "node:crypto";
import { NextRequest } from "next/server";
import {
  afterAll,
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
  };

  type WhereBatch = {
    commodityName?: BatchPanen["commodityName"];
    farmerName?: { contains: string; mode?: "insensitive" | "default" };
  };

  function filterRows(where?: WhereBatch): BatchPanen[] {
    let rows = [...dbState.batches].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
    if (where?.commodityName) {
      rows = rows.filter((r) => r.commodityName === where.commodityName);
    }
    if (where?.farmerName?.contains !== undefined) {
      const needle = where.farmerName.contains;
      const insensitive = where.farmerName.mode === "insensitive";
      rows = rows.filter((r) =>
        insensitive
          ? r.farmerName.toLowerCase().includes(needle.toLowerCase())
          : r.farmerName.includes(needle)
      );
    }
    return rows;
  }

  const mockPrisma = {
    batchPanen: {
      findMany: async (args?: {
        where?: WhereBatch;
        skip?: number;
        take?: number;
      }) => {
        const rows = filterRows(args?.where);
        const start = args?.skip ?? 0;
        const end = args?.take !== undefined ? start + args.take : undefined;
        return rows.slice(start, end);
      },
      count: async (args?: { where?: WhereBatch }) => {
        return filterRows(args?.where).length;
      },
    },
    $transaction: async (arg: unknown) => {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      throw new Error("Unsupported transaction argument");
    },
  };

  return { dbState, mockPrisma };
});

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

import { GET as listBatchPanen } from "../src/app/api/v1/batch-panen/route";

function buatReqGet(queryString = ""): NextRequest {
  return new NextRequest(
    new URL(`/api/v1/batch-panen${queryString}`, "http://localhost:3000"),
    { method: "GET" }
  );
}

describe("GET /api/v1/batch-panen?q= — A05 Mitigasi SQL Injection & Validasi Zod", () => {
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
    const daftarAwal = [
      {
        id: 1,
        farmerName: "Budi Santoso",
        commodityName: Komoditas.Cabai_Merah,
        weightKg: 250.5,
        grade: GradeMutu.GRADE_A,
        isOrganic: true,
        pemilikId: 1,
        createdAt: new Date("2026-12-20T08:00:00Z"),
      },
      {
        id: 7,
        farmerName: "Ani Lestari",
        commodityName: Komoditas.Cabai_Merah,
        weightKg: 180,
        grade: GradeMutu.GRADE_A,
        isOrganic: true,
        pemilikId: 7,
        createdAt: new Date("2026-12-22T08:00:00Z"),
      },
      {
        id: 8,
        farmerName: "Ani Lestari",
        commodityName: Komoditas.Tomat,
        weightKg: 320.5,
        grade: GradeMutu.GRADE_B,
        isOrganic: false,
        pemilikId: 7,
        createdAt: new Date("2026-12-22T09:00:00Z"),
      },
    ];

    dbState.batches = daftarAwal.map((item) => {
      const sig = tandatanganiBatchRecord(item);
      const encryptedFarmerPayout = enkripsiPayoutBatch(
        `SIMULASI-PAYOUT-${item.id}`,
        item.id,
        item.pemilikId
      );
      return {
        ...item,
        signature: sig.signature,
        keyId: sig.keyId,
        encryptedFarmerPayout,
      };
    });
  });

  afterAll(() => {
    process.env = envAsli;
  });

  it("memfilter nama petani secara case-insensitive dan menjaga integritas Ed25519 serta kerahasiaan payout", async () => {
    const res = await listBatchPanen(buatReqGet("?q=ani"));
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: Array<{
        id: number;
        farmerName: string;
        signatureVerified: boolean;
        farmerPayout?: string;
      }>;
      meta: { total: number; batas: number };
    };

    expect(json.meta.total).toBe(2);
    expect(json.data).toHaveLength(2);
    for (const item of json.data) {
      expect(item.farmerName).toBe("Ani Lestari");
      expect(item.signatureVerified).toBe(true);
      expect(item.farmerPayout).toBeUndefined();
    }
  });

  it("memperlakukan payload SQL injection sebagai string literal (0 hasil, tidak membocorkan tabel)", async () => {
    const payload = encodeURIComponent("' OR 1=1 -- ");
    const res = await listBatchPanen(buatReqGet(`?q=${payload}`));
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: unknown[];
      meta: { total: number };
    };
    expect(json.data).toEqual([]);
    expect(json.meta.total).toBe(0);
  });

  it("menganggap parameter q berisi spasi saja sebagai tanpa filter", async () => {
    const res = await listBatchPanen(buatReqGet("?q=%20%20%20"));
    expect(res.status).toBe(200);

    const json = (await res.json()) as {
      data: unknown[];
      meta: { total: number };
    };
    expect(json.meta.total).toBe(3);
    expect(json.data).toHaveLength(3);
  });

  it("menolak parameter q yang melebihi 100 karakter dengan 400 Problem Details", async () => {
    const panjang = "a".repeat(101);
    const res = await listBatchPanen(buatReqGet(`?q=${panjang}`));
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json"
    );
  });

  it("tetap menolak batas > 50 dengan 400 Problem Details saat dikombinasikan dengan q", async () => {
    const res = await listBatchPanen(buatReqGet("?q=Ani&batas=100"));
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain(
      "application/problem+json"
    );
  });
});
