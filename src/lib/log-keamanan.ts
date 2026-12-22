import "server-only";

export type JenisLogKeamanan = "akses_ditolak" | "login_gagal";

export interface EntriLogKeamanan {
  waktu: string;
  jenis: JenisLogKeamanan;
  data: Record<string, unknown>;
}

const POLA_KUNCI_SENSITIF =
  /password|katasandi|kata_sandi|sandi|passphrase|token|cookie|set-cookie|authorization|secret|sessionid|session_id|sesi|privatekey|private_key|encryption_key|apikey|api_key/i;

const KEDALAMAN_MAKS = 5;

/**
 * Menyamarkan alamat email agar PII tidak bocor di log keamanan.
 * Contoh: "ani@contoh.test" -> "a***@contoh.test"
 */
export function samarkanEmail(email: string): string {
  if (typeof email !== "string") {
    return "[email-tidak-valid]";
  }

  const bersih = email.trim().toLowerCase();
  if (!bersih) {
    return "[email-tidak-valid]";
  }

  const idxAt = bersih.lastIndexOf("@");
  if (idxAt <= 0 || idxAt === bersih.length - 1) {
    return "[email-tidak-valid]";
  }

  const lokal = bersih.slice(0, idxAt);
  const domain = bersih.slice(idxAt + 1);
  if (!lokal || !domain || domain.includes(" ")) {
    return "[email-tidak-valid]";
  }

  return `${lokal[0]}***@${domain}`;
}

function bersihkanNilai(nilai: unknown, kedalaman: number): unknown {
  if (kedalaman > KEDALAMAN_MAKS) {
    return "[kedalaman-maks]";
  }

  if (nilai === null || nilai === undefined) {
    return nilai;
  }

  if (nilai instanceof Error) {
    return { name: nilai.name };
  }

  if (Array.isArray(nilai)) {
    return nilai.map((item) => bersihkanNilai(item, kedalaman + 1));
  }

  if (typeof nilai === "object") {
    if (nilai instanceof Date) {
      return nilai.toISOString();
    }
    return bersihkanObjek(nilai as Record<string, unknown>, kedalaman + 1);
  }

  return nilai;
}

function bersihkanObjek(
  objek: Record<string, unknown>,
  kedalaman: number
): Record<string, unknown> {
  const hasil: Record<string, unknown> = {};

  for (const [kunci, nilai] of Object.entries(objek)) {
    if (POLA_KUNCI_SENSITIF.test(kunci)) {
      continue;
    }

    if (
      kunci.toLowerCase() === "email" &&
      typeof nilai === "string" &&
      nilai.includes("@")
    ) {
      hasil[kunci] = samarkanEmail(nilai);
      continue;
    }

    hasil[kunci] = bersihkanNilai(nilai, kedalaman);
  }

  return hasil;
}

/**
 * Mencatat peristiwa keamanan sebagai log JSON satu baris dengan timestamp ISO 8601.
 * Secara defensif membuang field sensitif (password, token, cookie, secret, dsb.)
 * dan menyamarkan properti email bila disertakan.
 */
export function catatKejadian(
  jenis: JenisLogKeamanan,
  data: Record<string, unknown> = {}
): EntriLogKeamanan {
  const entri: EntriLogKeamanan = {
    waktu: new Date().toISOString(),
    jenis,
    data: bersihkanObjek(data, 0),
  };

  const baris = JSON.stringify(entri);
  console.warn(baris);

  return entri;
}

export const catatLogKeamanan = catatKejadian;
