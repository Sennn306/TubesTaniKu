import "server-only";

export const MAKS_PERCOBAAN_LOGIN = 5;
export const JENDELA_RATE_LIMIT_MS = 60_000;

export interface OpsiRateLimit {
  maksPercobaan?: number;
  jendelaMs?: number;
  sekarangMs?: number;
}

export interface HasilRateLimit {
  diizinkan: boolean;
  sisa: number;
  retryAfterDetik: number;
}

interface EntriRateLimit {
  jumlah: number;
  mulaiMs: number;
}

const penyimpanan = new Map<string, EntriRateLimit>();

function normalisasiKunci(kunci: string): string {
  return kunci.trim().toLowerCase();
}

function ambilEntriAktif(
  kunciNorm: string,
  sekarangMs: number,
  jendelaMs: number
): EntriRateLimit | null {
  const entri = penyimpanan.get(kunciNorm);
  if (!entri) {
    return null;
  }
  if (sekarangMs - entri.mulaiMs >= jendelaMs) {
    penyimpanan.delete(kunciNorm);
    return null;
  }
  return entri;
}

function hitungStatus(
  entri: EntriRateLimit | null,
  maksPercobaan: number,
  jendelaMs: number,
  sekarangMs: number
): HasilRateLimit {
  if (!entri) {
    return {
      diizinkan: true,
      sisa: maksPercobaan,
      retryAfterDetik: 0,
    };
  }

  if (entri.jumlah >= maksPercobaan) {
    const sisaMs = entri.mulaiMs + jendelaMs - sekarangMs;
    return {
      diizinkan: false,
      sisa: 0,
      retryAfterDetik: Math.max(1, Math.ceil(sisaMs / 1000)),
    };
  }

  return {
    diizinkan: true,
    sisa: maksPercobaan - entri.jumlah,
    retryAfterDetik: 0,
  };
}

/**
 * Memeriksa apakah kunci masih diizinkan mencoba operasi (fixed-window in-memory).
 */
export function periksaRateLimit(
  kunci: string,
  opsi: OpsiRateLimit = {}
): HasilRateLimit {
  const maksPercobaan = opsi.maksPercobaan ?? MAKS_PERCOBAAN_LOGIN;
  const jendelaMs = opsi.jendelaMs ?? JENDELA_RATE_LIMIT_MS;
  const sekarangMs = opsi.sekarangMs ?? Date.now();
  const kunciNorm = normalisasiKunci(kunci);

  const entri = ambilEntriAktif(kunciNorm, sekarangMs, jendelaMs);
  return hitungStatus(entri, maksPercobaan, jendelaMs, sekarangMs);
}

/**
 * Mencatat satu kegagalan pada kunci terkait dan mengembalikan status rate limit terbaru.
 */
export function catatKegagalanRateLimit(
  kunci: string,
  opsi: OpsiRateLimit = {}
): HasilRateLimit {
  const maksPercobaan = opsi.maksPercobaan ?? MAKS_PERCOBAAN_LOGIN;
  const jendelaMs = opsi.jendelaMs ?? JENDELA_RATE_LIMIT_MS;
  const sekarangMs = opsi.sekarangMs ?? Date.now();
  const kunciNorm = normalisasiKunci(kunci);

  let entri = ambilEntriAktif(kunciNorm, sekarangMs, jendelaMs);
  if (!entri) {
    entri = { jumlah: 1, mulaiMs: sekarangMs };
    penyimpanan.set(kunciNorm, entri);
  } else {
    entri.jumlah += 1;
  }

  return hitungStatus(entri, maksPercobaan, jendelaMs, sekarangMs);
}

/**
 * Mereset counter rate limit untuk satu kunci (saat login berhasil),
 * atau seluruh store bila dipanggil tanpa argumen (untuk unit test).
 */
export function resetRateLimit(kunci?: string): void {
  if (kunci === undefined) {
    penyimpanan.clear();
    return;
  }
  penyimpanan.delete(normalisasiKunci(kunci));
}
