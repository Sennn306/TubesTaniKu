import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { NextRequest } from "next/server";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { GET, PATCH, DELETE } from "@/app/api/v1/batch-panen/[id]/route";

function buatCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API /api/v1/batch-panen/[id]", () => {
  let batchId = 0;

  beforeEach(async () => {
    vi.clearAllMocks();
    await prisma.qualityCheck.deleteMany();
    await prisma.batchPanen.deleteMany();

    const created = await prisma.batchPanen.create({
      data: {
        farmerName: "Petani Detail Uji",
        commodityName: "Beras_Organik",
        weightKg: 30,
        grade: "GRADE_A",
        isOrganic: true,
      },
    });
    batchId = created.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("GET mengembalikan 200 untuk ID yang valid", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/v1/batch-panen/${batchId}`
    );
    const res = await GET(req, buatCtx(String(batchId)));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toMatchObject({
      id: batchId,
      farmerName: "Petani Detail Uji",
      commodityName: "Beras Organik",
      weightKg: 30,
      grade: "GRADE_A",
      isOrganic: true,
    });
  });

  it("GET mengembalikan 404 untuk ID yang tidak ditemukan", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/v1/batch-panen/999999"
    );
    const res = await GET(req, buatCtx("999999"));

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("PATCH mengembalikan 200, memperbarui data, dan memanggil revalidateTag", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/v1/batch-panen/${batchId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weightKg: 45 }),
      }
    );
    const res = await PATCH(req, buatCtx(String(batchId)));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.weightKg).toBe(45);
    expect(revalidateTag).toHaveBeenCalledWith("batch-panen", "max");
  });

  it("PATCH mengembalikan 422 untuk body kosong dan tidak memanggil revalidateTag", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/v1/batch-panen/${batchId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }
    );
    const res = await PATCH(req, buatCtx(String(batchId)));

    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE mengembalikan 204, memanggil revalidateTag, lalu GET mengembalikan 404", async () => {
    const delReq = new NextRequest(
      `http://localhost:3000/api/v1/batch-panen/${batchId}`,
      { method: "DELETE" }
    );
    const delRes = await DELETE(delReq, buatCtx(String(batchId)));

    expect(delRes.status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith("batch-panen", "max");

    const getReq = new NextRequest(
      `http://localhost:3000/api/v1/batch-panen/${batchId}`
    );
    const getRes = await GET(getReq, buatCtx(String(batchId)));
    expect(getRes.status).toBe(404);
  });

  it("DELETE mengembalikan 404 untuk ID yang tidak ditemukan", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/v1/batch-panen/999999",
      { method: "DELETE" }
    );
    const res = await DELETE(req, buatCtx("999999"));

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
