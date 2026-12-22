import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Role } from "../generated/prisma/client";
import { hashKataSandi } from "@/lib/password";
import {
  JENDELA_RATE_LIMIT_MS,
  MAKS_PERCOBAAN_LOGIN,
  catatKegagalanRateLimit,
  periksaRateLimit,
  resetRateLimit,
} from "@/lib/rate-limit";

const SANDI_BENAR_UJI = "SandiSintetisUji99!";
const SANDI_SALAH_UJI = "SandiSalahUji00!";

const { mockFindUnique, mockBuatSesi, mockHapusSesi, mockHeaders, mockRedirect } =
  vi.hoisted(() => ({
    mockFindUnique: vi.fn(),
    mockBuatSesi: vi.fn(),
    mockHapusSesi: vi.fn(),
    mockHeaders: vi.fn(),
    mockRedirect: vi.fn((url: string) => {
      throw new Error(`NEXT_REDIRECT:${url}`);
    }),
  }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mockFindUnique,
    },
  },
}));

vi.mock("@/lib/sesi", () => ({
  buatSesi: mockBuatSesi,
  hapusSesi: mockHapusSesi,
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

import { masuk } from "@/app/masuk/actions";

function buatFormLogin(email: string, kataSandi: string): FormData {
  const fd = new FormData();
  fd.set("email", email);
  fd.set("kataSandi", kataSandi);
  return fd;
}

describe("rate-limit — fixed-window in-memory", () => {
  beforeEach(() => {
    resetRateLimit();
  });

  it("membatasi 5 percobaan gagal per 60 detik lalu mengembalikan retryAfterDetik", () => {
    const t0 = 1_000_000;
    const kunci = "203.0.113.10:ani@contoh.test";

    expect(periksaRateLimit(kunci, { sekarangMs: t0 })).toEqual({
      diizinkan: true,
      sisa: MAKS_PERCOBAAN_LOGIN,
      retryAfterDetik: 0,
    });

    for (let i = 1; i <= 4; i++) {
      const h = catatKegagalanRateLimit(kunci, { sekarangMs: t0 + i * 1000 });
      expect(h).toEqual({
        diizinkan: true,
        sisa: MAKS_PERCOBAAN_LOGIN - i,
        retryAfterDetik: 0,
      });
    }

    const ke5 = catatKegagalanRateLimit(kunci, { sekarangMs: t0 + 5_000 });
    expect(ke5.diizinkan).toBe(false);
    expect(ke5.sisa).toBe(0);
    expect(ke5.retryAfterDetik).toBe(56);

    const cekKe6 = periksaRateLimit(kunci, { sekarangMs: t0 + 10_000 });
    expect(cekKe6.diizinkan).toBe(false);
    expect(cekKe6.sisa).toBe(0);
    expect(cekKe6.retryAfterDetik).toBeGreaterThanOrEqual(1);
    expect(cekKe6.retryAfterDetik).toBeLessThanOrEqual(60);
  });

  it("memulihkan kuota setelah jendela 60 detik kedaluwarsa", () => {
    const t0 = 2_000_000;
    const kunci = "203.0.113.10:budi@contoh.test";

    for (let i = 0; i < 5; i++) {
      catatKegagalanRateLimit(kunci, { sekarangMs: t0 });
    }
    expect(periksaRateLimit(kunci, { sekarangMs: t0 + 59_000 }).diizinkan).toBe(
      false
    );

    const sesudah = periksaRateLimit(kunci, {
      sekarangMs: t0 + JENDELA_RATE_LIMIT_MS,
    });
    expect(sesudah).toEqual({
      diizinkan: true,
      sisa: 5,
      retryAfterDetik: 0,
    });
  });

  it("mengisolasi kunci ip:email dan mendukung reset spesifik", () => {
    const k1 = "10.0.0.1:ani@contoh.test";
    const k2 = "10.0.0.2:ani@contoh.test";
    const k3 = "10.0.0.1:budi@contoh.test";

    for (let i = 0; i < 5; i++) {
      catatKegagalanRateLimit(k1);
    }

    expect(periksaRateLimit(k1).diizinkan).toBe(false);
    expect(periksaRateLimit(k2).diizinkan).toBe(true);
    expect(periksaRateLimit(k3).diizinkan).toBe(true);

    resetRateLimit(k1);
    expect(periksaRateLimit(k1).diizinkan).toBe(true);
  });
});

describe("masuk() — integrasi rate limit (A07) & logging keamanan (A09)", () => {
  const hashAni = hashKataSandi(SANDI_BENAR_UJI);

  beforeEach(() => {
    resetRateLimit();
    mockFindUnique.mockReset();
    mockBuatSesi.mockReset();
    mockHapusSesi.mockReset();
    mockHeaders.mockReset();
    mockRedirect.mockClear();

    mockHeaders.mockResolvedValue(
      new Headers({ "x-forwarded-for": "203.0.113.10" })
    );
    mockFindUnique.mockImplementation(
      async (args: { where: { email: string } }) => {
        if (args.where.email === "ani@contoh.test") {
          return {
            id: 7,
            email: "ani@contoh.test",
            name: "Ani Lestari (Petani Uji)",
            role: Role.PETANI,
            passwordHash: hashAni,
          };
        }
        return null;
      }
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mengizinkan 5 gagal normal lalu menolak percobaan 6-8 dengan rate limit dan mencatat JSON login_gagal", async () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Percobaan 1 s.d. 5: pesan autentikasi normal + log login_gagal
    for (let i = 1; i <= 5; i++) {
      const hasil = await masuk(
        {},
        buatFormLogin("ani@contoh.test", SANDI_SALAH_UJI)
      );
      expect(hasil.sukses).toBe(false);
      expect(hasil.pesan).toBe("Email atau kata sandi salah.");
    }
    expect(mockFindUnique).toHaveBeenCalledTimes(5);

    // Percobaan 6 s.d. 8: ditolak sebelum query DB / scrypt
    for (let i = 6; i <= 8; i++) {
      const hasil = await masuk(
        {},
        buatFormLogin("ani@contoh.test", SANDI_SALAH_UJI)
      );
      expect(hasil.sukses).toBe(false);
      expect(hasil.pesan).toMatch(
        /^Terlalu banyak percobaan masuk\. Coba lagi dalam \d+ detik\.$/
      );
    }
    // DB tidak dipanggil lagi pada percobaan ke-6 s.d. ke-8
    expect(mockFindUnique).toHaveBeenCalledTimes(5);

    expect(spyWarn).toHaveBeenCalledTimes(8);
    for (let idx = 0; idx < 8; idx++) {
      const baris = String(spyWarn.mock.calls[idx]?.[0]);
      expect(baris).not.toMatch(/[\r\n]/);
      expect(baris).not.toContain("ani@contoh.test");
      expect(baris).not.toContain(SANDI_SALAH_UJI);

      const log = JSON.parse(baris) as {
        waktu: string;
        jenis: string;
        data: Record<string, unknown>;
      };
      expect(log.jenis).toBe("login_gagal");
      expect(log.data.email).toBe("a***@contoh.test");
      expect(log.data.rute).toBe("/masuk");
      if (idx < 5) {
        expect(log.data.alasan).toBe("kredensial_tidak_valid");
      } else {
        expect(log.data.alasan).toBe("terlalu_banyak_percobaan");
        expect(Number(log.data.retryAfterDetik)).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("memberlakukan pesan seragam pada email tidak terdaftar (anti-user-enumeration)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    for (let i = 1; i <= 5; i++) {
      const hasil = await masuk(
        {},
        buatFormLogin("tidakada@contoh.test", SANDI_SALAH_UJI)
      );
      expect(hasil.pesan).toBe("Email atau kata sandi salah.");
    }

    const ke6 = await masuk(
      {},
      buatFormLogin("tidakada@contoh.test", SANDI_SALAH_UJI)
    );
    expect(ke6.pesan).toMatch(
      /^Terlalu banyak percobaan masuk\. Coba lagi dalam \d+ detik\.$/
    );
  });

  it("mereset counter rate limit ketika login berhasil", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});

    // 3 kegagalan awal
    for (let i = 1; i <= 3; i++) {
      const hasil = await masuk(
        {},
        buatFormLogin("ani@contoh.test", SANDI_SALAH_UJI)
      );
      expect(hasil.pesan).toBe("Email atau kata sandi salah.");
    }

    // Login berhasil -> redirect dan reset counter
    await expect(
      masuk({}, buatFormLogin("ani@contoh.test", SANDI_BENAR_UJI))
    ).rejects.toThrow("NEXT_REDIRECT:/katalog/tambah");
    expect(mockBuatSesi).toHaveBeenCalledWith(7);

    // Setelah reset, 5 kegagalan berikutnya kembali dianggap normal sebelum ke-6 diblokir
    for (let i = 1; i <= 5; i++) {
      const hasil = await masuk(
        {},
        buatFormLogin("ani@contoh.test", SANDI_SALAH_UJI)
      );
      expect(hasil.pesan).toBe("Email atau kata sandi salah.");
    }
    const ke6 = await masuk(
      {},
      buatFormLogin("ani@contoh.test", SANDI_SALAH_UJI)
    );
    expect(ke6.pesan).toMatch(/Terlalu banyak percobaan masuk/);
  });
});
