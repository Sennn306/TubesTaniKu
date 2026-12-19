import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import type { Role } from "../../generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface DataSesi {
  sessionId: string;
  userId: number;
  email: string;
  name: string;
  role: Role;
  kedaluwarsa: number;
}

const DELAPAN_JAM_DETIK = 60 * 60 * 8;
const NAMA_COOKIE_SESI = "sesi";

function ekstrakCookieDariHeader(
  cookieHeader: string | null,
  nama: string
): string | undefined {
  if (!cookieHeader) return undefined;
  const pasangan = cookieHeader.split(";");
  for (const bagian of pasangan) {
    const idx = bagian.indexOf("=");
    if (idx === -1) continue;
    const k = bagian.slice(0, idx).trim();
    if (k === nama) {
      return decodeURIComponent(bagian.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export async function buatSesi(userId: number): Promise<string> {
  const id = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + DELAPAN_JAM_DETIK * 1000);

  await prisma.session.create({
    data: {
      id,
      userId,
      expiresAt,
    },
  });

  (await cookies()).set(NAMA_COOKIE_SESI, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DELAPAN_JAM_DETIK,
  });

  return id;
}

export async function bacaSesiDariToken(
  token: string | undefined | null
): Promise<DataSesi | null> {
  if (!token || !token.trim()) return null;

  const record = await prisma.session.findUnique({
    where: { id: token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
        },
      },
    },
  });

  if (!record) return null;

  if (record.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id: token } }).catch(() => undefined);
    return null;
  }

  return {
    sessionId: record.id,
    userId: record.user.id,
    email: record.user.email,
    name: record.user.name,
    role: record.user.role,
    kedaluwarsa: record.expiresAt.getTime(),
  };
}

export async function bacaSesi(): Promise<DataSesi | null> {
  const token = (await cookies()).get(NAMA_COOKIE_SESI)?.value;
  return bacaSesiDariToken(token);
}

export async function bacaSesiDariRequest(
  request: Request
): Promise<DataSesi | null> {
  const token = ekstrakCookieDariHeader(
    request.headers.get("cookie"),
    NAMA_COOKIE_SESI
  );
  return bacaSesiDariToken(token);
}

export async function hapusSesi(): Promise<void> {
  const toko = await cookies();
  const id = toko.get(NAMA_COOKIE_SESI)?.value;
  if (id) {
    await prisma.session.deleteMany({ where: { id } }).catch(() => undefined);
  }
  toko.delete(NAMA_COOKIE_SESI);
}
