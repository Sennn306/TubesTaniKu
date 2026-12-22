import { afterEach, describe, expect, it, vi } from "vitest";
import {
  catatKejadian,
  catatLogKeamanan,
  samarkanEmail,
} from "@/lib/log-keamanan";

describe("log-keamanan", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("menyamarkan email valid dan menormalisasi ke lowercase", () => {
    expect(samarkanEmail("ani@contoh.test")).toBe("a***@contoh.test");
    expect(samarkanEmail("  Budi@Contoh.Test  ")).toBe("b***@contoh.test");
    expect(samarkanEmail("x@uji.local")).toBe("x***@uji.local");
  });

  it("mengembalikan penanda aman untuk input email tidak valid", () => {
    expect(samarkanEmail("")).toBe("[email-tidak-valid]");
    expect(samarkanEmail("   ")).toBe("[email-tidak-valid]");
    expect(samarkanEmail("tanpa-at")).toBe("[email-tidak-valid]");
    expect(samarkanEmail("@domain.test")).toBe("[email-tidak-valid]");
    expect(samarkanEmail("lokal@")).toBe("[email-tidak-valid]");
  });

  it("mengekspor catatLogKeamanan sebagai alias identik dari catatKejadian", () => {
    expect(catatLogKeamanan).toBe(catatKejadian);
  });

  it("menulis log JSON satu baris dengan waktu ISO 8601 dan jenis sesuai", () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const entriAkses = catatLogKeamanan("akses_ditolak", {
      rute: "/api/v1/batch-panen/1",
      metode: "PATCH",
      status: 403,
      alasan: "bukan_pemilik",
    });

    const entriLogin = catatLogKeamanan("login_gagal", {
      rute: "/masuk",
      alasan: "kredensial_tidak_cocok",
    });

    expect(spyWarn).toHaveBeenCalledTimes(2);

    const baris1 = String(spyWarn.mock.calls[0]?.[0]);
    const baris2 = String(spyWarn.mock.calls[1]?.[0]);

    expect(baris1).not.toMatch(/[\r\n]/);
    expect(baris2).not.toMatch(/[\r\n]/);

    const parsed1 = JSON.parse(baris1) as typeof entriAkses;
    const parsed2 = JSON.parse(baris2) as typeof entriLogin;

    expect(parsed1).toEqual(entriAkses);
    expect(parsed2).toEqual(entriLogin);
    expect(parsed1.jenis).toBe("akses_ditolak");
    expect(parsed2.jenis).toBe("login_gagal");
    expect(Number.isNaN(Date.parse(parsed1.waktu))).toBe(false);
    expect(parsed1.waktu).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(parsed1.data).toEqual({
      rute: "/api/v1/batch-panen/1",
      metode: "PATCH",
      status: 403,
      alasan: "bukan_pemilik",
    });
  });

  it("membuang field sensitif di level atas maupun nested object (uji negatif redaction)", () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const nilaiRahasia = [
      "RAHASIA_PASS_123",
      "RAHASIA_SANDI_456",
      "scrypt$deadbeef$hash",
      "RAHASIA_TOKEN_789",
      "sesi=RAHASIA_COOKIE_ABC",
      "Bearer RAHASIA_AUTH_DEF",
      "RAHASIA_SESSION_GHI",
      "RAHASIA_SECRET_JKL",
    ];

    catatLogKeamanan("login_gagal", {
      alasan: "uji_redaction",
      password: nilaiRahasia[0],
      kataSandi: nilaiRahasia[1],
      passwordHash: nilaiRahasia[2],
      token: nilaiRahasia[3],
      cookie: nilaiRahasia[4],
      authorization: nilaiRahasia[5],
      sessionId: nilaiRahasia[6],
      secret: nilaiRahasia[7],
      konteks: {
        aksi: "masuk",
        nestedPassword: nilaiRahasia[0],
        headers: {
          "set-cookie": nilaiRahasia[4],
          Authorization: nilaiRahasia[5],
          "x-request-id": "req-001",
        },
      },
      galat: new Error("detail internal tidak boleh bocor"),
    });

    const baris = String(spyWarn.mock.calls[0]?.[0]);
    for (const rahasia of nilaiRahasia) {
      expect(baris).not.toContain(rahasia);
    }
    expect(baris).not.toContain("detail internal tidak boleh bocor");

    const parsed = JSON.parse(baris) as { data: Record<string, unknown> };
    expect(parsed.data).toEqual({
      alasan: "uji_redaction",
      konteks: {
        aksi: "masuk",
        headers: {
          "x-request-id": "req-001",
        },
      },
      galat: { name: "Error" },
    });
  });

  it("otomatis menyamarkan field email di dalam data log", () => {
    const spyWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    catatLogKeamanan("login_gagal", {
      email: "ani@contoh.test",
      konteks: {
        email: "Budi@Contoh.Test",
      },
    });

    const baris = String(spyWarn.mock.calls[0]?.[0]);
    expect(baris).not.toContain("ani@contoh.test");
    expect(baris).not.toContain("Budi@Contoh.Test");

    const parsed = JSON.parse(baris) as {
      data: { email: string; konteks: { email: string } };
    };
    expect(parsed.data.email).toBe("a***@contoh.test");
    expect(parsed.data.konteks.email).toBe("b***@contoh.test");
  });
});
