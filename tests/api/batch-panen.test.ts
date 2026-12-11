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
import { GET, POST } from "@/app/api/v1/batch-panen/route";

describe("API /api/v1/batch-panen", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await prisma.qualityCheck.deleteMany();
    await prisma.batchPanen.deleteMany();

    await prisma.batchPanen.create({
      data: {
        farmerName: "Petani Uji Sintetis",
        commodityName: "Cabai_Merah",
        weightKg: 25.5,
        grade: "GRADE_A",
        isOrganic: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("GET mengembalikan 200 dengan satu data dan metadata paginasi", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/batch-panen");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      farmerName: "Petani Uji Sintetis",
      commodityName: "Cabai Merah",
      weightKg: 25.5,
      grade: "GRADE_A",
      isOrganic: true,
    });
    expect(body.meta).toEqual({
      halaman: 1,
      batas: 10,
      total: 1,
      totalHalaman: 1,
    });
  });

  it.each([
    ["halaman=0", "http://localhost:3000/api/v1/batch-panen?halaman=0"],
    ["batas=100", "http://localhost:3000/api/v1/batch-panen?batas=100"],
    [
      "komoditas tidak valid",
      "http://localhost:3000/api/v1/batch-panen?komoditas=Jagung",
    ],
  ])("GET mengembalikan 400 untuk query tidak valid (%s)", async (_label, url) => {
    const req = new NextRequest(url);
    const res = await GET(req);

    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("POST mengembalikan 201, header Location, dan memanggil revalidateTag", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/batch-panen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        farmerName: "Petani Uji Baru",
        commodityName: "Tomat",
        weightKg: 42.5,
        grade: "GRADE_B",
        isOrganic: false,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);

    const body = await res.json();
    const location = res.headers.get("location");
    expect(location).toMatch(/^\/api\/v1\/batch-panen\/\d+$/);
    expect(location).toBe(`/api/v1/batch-panen/${body.data.id}`);
    expect(body.data).toMatchObject({
      farmerName: "Petani Uji Baru",
      commodityName: "Tomat",
      weightKg: 42.5,
      grade: "GRADE_B",
      isOrganic: false,
    });
    expect(revalidateTag).toHaveBeenCalledWith("batch-panen", "max");
  });

  it.each([
    ["JSON rusak", "{bukan-json-valid", 400],
    [
      "field wajib kosong",
      JSON.stringify({
        farmerName: "",
        commodityName: "Tomat",
        weightKg: 10,
        grade: "GRADE_A",
      }),
      422,
    ],
    [
      "nilai kategori di luar pilihan",
      JSON.stringify({
        farmerName: "Petani Kategori Salah",
        commodityName: "Jagung",
        weightKg: 10,
        grade: "GRADE_A",
      }),
      422,
    ],
    [
      "duplikasi kombinasi farmerName dan commodityName",
      JSON.stringify({
        farmerName: "Petani Uji Sintetis",
        commodityName: "Cabai Merah",
        weightKg: 15,
        grade: "GRADE_B",
      }),
      409,
    ],
  ])(
    "POST kasus galat ($0) mengembalikan status $2",
    async (_label, rawBody, expectedStatus) => {
      const req = new NextRequest("http://localhost:3000/api/v1/batch-panen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: rawBody,
      });

      const res = await POST(req);

      expect(res.status).toBe(expectedStatus);
      expect(res.headers.get("content-type")).toContain(
        "application/problem+json"
      );
      expect(revalidateTag).not.toHaveBeenCalled();
    }
  );
});
