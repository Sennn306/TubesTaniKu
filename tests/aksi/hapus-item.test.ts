import { beforeEach, describe, expect, it, vi } from "vitest";
import { ambilSesi } from "@/lib/dal";
import { hapusItem } from "@/app/dasbor/actions";
import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";
import { A, B, buatDataUji } from "../datauji";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
const sebagai = (p: Pengguna | null) =>
  vi.mocked(ambilSesi).mockResolvedValue(p);

let id = 0;
const kirim = () => {
  const fd = new FormData();
  fd.set("id", String(id));
  return hapusItem({}, fd);
};
const sisa = () => prisma.batchPanen.count({ where: { id } });

beforeEach(async () => {
  id = (await buatDataUji()).id;
});

describe("Server Action hapusItem dipanggil langsung", () => {
  it.each<[string, Pengguna | null, string, number]>([
    ["tanpa sesi", null, "Silakan masuk terlebih dahulu.", 1],
    ["pengguna lain (IDOR)", B, "Item tidak ditemukan.", 1],
    ["pemilik", A, "Item dihapus.", 0],
  ])("%s", async (_nama, p, pesan, jumlahSisa) => {
    sebagai(p);
    expect((await kirim()).pesan).toBe(pesan);
    expect(await sisa()).toBe(jumlahSisa);
  });
});
