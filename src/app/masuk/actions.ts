"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { skemaMasuk } from "@/lib/skema";
import { buatSesi, hapusSesi } from "@/lib/sesi";
import { verifikasiKataSandi } from "@/lib/password";
import type { StatusForm } from "@/lib/status-form";

// Dummy hash scrypt sintaktis valid untuk mencegah user-enumeration timing attack saat email tidak ditemukan
const DUMMY_SCRYPT_HASH =
  "scrypt$00112233445566778899aabbccddeeff$" + "00".repeat(64);

export async function masuk(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const mentah = Object.fromEntries(formData);
  const hasil = skemaMasuk.safeParse(mentah);

  if (!hasil.success) {
    return { galat: z.flattenError(hasil.error).fieldErrors };
  }

  const { email, kataSandi } = hasil.data;
  const pengguna = await prisma.user.findUnique({
    where: { email },
  });

  if (!pengguna) {
    verifikasiKataSandi(kataSandi, DUMMY_SCRYPT_HASH);
    return { pesan: "Email atau kata sandi salah." };
  }

  const kataSandiCocok = verifikasiKataSandi(kataSandi, pengguna.passwordHash);
  if (!kataSandiCocok) {
    return { pesan: "Email atau kata sandi salah." };
  }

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
