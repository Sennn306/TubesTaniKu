import { describe, test, expect } from "vitest";
import { ambilInfoCuacaPascapanen } from "../src/lib/cuaca-microhub";

describe("Integrasi Layanan Eksternal Open-Meteo & Fallback Pascapanen", () => {
  test("1. Menguraikan respons valid Open-Meteo dan menyusun rekomendasi spesifik komoditas", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          current: {
            time: "2026-12-19T13:00",
            temperature_2m: 28.4,
            relative_humidity_2m: 89,
            weather_code: 2,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    const hasil = await ambilInfoCuacaPascapanen("Cabai_Merah", mockFetch);
    expect(hasil.sumber).toBe("open-meteo");
    expect(hasil.suhuCelsius).toBe(28.4);
    expect(hasil.kelembapanPersen).toBe(89);
    expect(hasil.rekomendasiPenyimpanan).toContain("pra-pendinginan");
  });

  test("2. Graceful fallback ketika layanan Open-Meteo mengalami gangguan jaringan / HTTP 503", async () => {
    const failingFetch: typeof fetch = async () =>
      new Response("Service Unavailable", { status: 503 });

    const hasil = await ambilInfoCuacaPascapanen("Beras_Organik", failingFetch);
    expect(hasil.sumber).toBe("fallback");
    expect(hasil.suhuCelsius).toBeNull();
    expect(hasil.catatanFallback).toBeDefined();
    expect(hasil.rekomendasiPenyimpanan).toContain("beras organik");
  });
});
