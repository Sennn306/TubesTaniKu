"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { skemaMasuk } from "@/lib/skema";
import { buatSesi, hapusSesi } from "@/lib/sesi";
import { verifikasiKataSandi } from "@/lib/password";
import { catatKejadian, samarkanEmail } from "@/lib/log-keamanan";
import {
  catatKegagalanRateLimit,
  periksaRateLimit,
  resetRateLimit,
} from "@/lib/rate-limit";
import type { StatusForm } from "@/lib/status-form";

// Dummy hash scrypt sintaktis valid untuk mencegah user-enumeration timing attack saat email tidak ditemukan
const DUMMY_SCRYPT_HASH =
  "scrypt$00112233445566778899aabbccddeeff$" + "00".repeat(64);

async function ambilIpKlien(): Promise<string> {
  try {
    const daftarHeader = await headers();
    const forwarded = daftarHeader.get("x-forwarded-for");
    if (forwarded) {
      const ipPertama = forwarded.split(",")[0]?.trim();
      if (ipPertama) return ipPertama;
    }
    const realIp = daftarHeader.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  } catch {
    // Fallback aman bila dipanggil di luar request context Next.js
  }
  return "lokal";
}

export async function masuk(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const emailMentah = String(formData.get("email") ?? "").trim();
  const nilai = { email: emailMentah };

  const mentah = Object.fromEntries(formData);
  const hasil = skemaMasuk.safeParse(mentah);

  if (!hasil.success) {
    return {
      sukses: false,
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali format email dan kata sandi Anda.",
      nilai,
    };
  }

  const { email, kataSandi } = hasil.data;
  const ip = await ambilIpKlien();
  const kunciLimit = `${ip}:${email}`;

  const statusLimit = periksaRateLimit(kunciLimit);
  if (!statusLimit.diizinkan) {
    catatKejadian("login_gagal", {
      email: samarkanEmail(email),
      rute: "/masuk",
      alasan: "terlalu_banyak_percobaan",
      retryAfterDetik: statusLimit.retryAfterDetik,
    });
    return {
      sukses: false,
      pesan: `Terlalu banyak percobaan masuk. Coba lagi dalam ${statusLimit.retryAfterDetik} detik.`,
      nilai: { email },
    };
  }

  const pengguna = await prisma.user.findUnique({
    where: { email },
  });

  if (!pengguna) {
    verifikasiKataSandi(kataSandi, DUMMY_SCRYPT_HASH);
    catatKegagalanRateLimit(kunciLimit);
    catatKejadian("login_gagal", {
      email: samarkanEmail(email),
      rute: "/masuk",
      alasan: "kredensial_tidak_valid",
    });
    return {
      sukses: false,
      pesan: "Email atau kata sandi salah.",
      nilai: { email },
    };
  }

  const kataSandiCocok = verifikasiKataSandi(kataSandi, pengguna.passwordHash);
  if (!kataSandiCocok) {
    catatKegagalanRateLimit(kunciLimit);
    catatKejadian("login_gagal", {
      email: samarkanEmail(email),
      rute: "/masuk",
      alasan: "kredensial_tidak_valid",
    });
    return {
      sukses: false,
      pesan: "Email atau kata sandi salah.",
      nilai: { email },
    };
  }

  resetRateLimit(kunciLimit);
  await buatSesi(pengguna.id);

  if (pengguna.role === "QC") {
    redirect("/qc");
  }
  redirect("/katalog/tambah");
}

export async function keluar() {
  await hapusSesi();
  redirect("/");
}
