import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilCuaca } from "@/lib/eksternal/cuaca";

function stubFetch(
  impl: (input: string | URL | Request, init?: RequestInit) => Promise<Response>
) {
  const mockFetch = vi.fn(impl);
  vi.stubGlobal("fetch", mockFetch);
  return mockFetch;
}

describe("ambilCuaca", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("respons valid mengembalikan data cuaca dan URL berisi current=temperature_2m", async () => {
    const mockFetch = stubFetch(async () =>
      Response.json({
        current: {
          time: "2026-10-16T15:30",
          temperature_2m: 31.2,
        },
      })
    );

    const hasil = await ambilCuaca();

    expect(hasil).toEqual({
      suhuC: 31.2,
      waktu: "2026-10-16T15:30",
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const calledUrl = String(mockFetch.mock.calls[0]?.[0]);
    expect(calledUrl).toContain("current=temperature_2m");
  });

  it("status 503 mengembalikan null", async () => {
    stubFetch(async () => new Response(null, { status: 503 }));

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });

  it("format respons berubah mengembalikan null", async () => {
    stubFetch(async () =>
      Response.json({
        current: {
          temp: "panas",
        },
      })
    );

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });

  it("fetch melempar TimeoutError mengembalikan null", async () => {
    stubFetch(async () => {
      throw new DOMException("habis", "TimeoutError");
    });

    const hasil = await ambilCuaca();
    expect(hasil).toBeNull();
  });
});
