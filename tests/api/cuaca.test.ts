import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/eksternal/cuaca", () => ({
  ambilCuaca: vi.fn(),
}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { GET } from "@/app/api/v1/cuaca/route";

describe("API GET /api/v1/cuaca", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengembalikan 200 dengan Cache-Control no-store dan body sesuai nilai tiruan", async () => {
    const dataTiruan = { suhuC: 31.2, waktu: "2026-10-16T15:30" };
    vi.mocked(ambilCuaca).mockResolvedValueOnce(dataTiruan);

    const req = new NextRequest("http://localhost:3000/api/v1/cuaca");
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual(dataTiruan);
  });

  it("mengembalikan 503 dengan Content-Type application/problem+json saat ambilCuaca null", async () => {
    vi.mocked(ambilCuaca).mockResolvedValueOnce(null);

    const req = new NextRequest("http://localhost:3000/api/v1/cuaca");
    const res = await GET(req);

    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    const body = await res.json();
    expect(body).toMatchObject({
      title: "Service Unavailable",
      status: 503,
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
    });
  });
});
