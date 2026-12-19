import "server-only";
import crypto from "crypto";

export interface BatchData {
  batchId?: string;
  farmerId?: string;
  hubId?: string;
  farmerName?: string;
  commodityName: string;
  weightKg: number;
  grade: string;
  isOrganic?: boolean;
  pemilikId?: number | null;
  timestamp?: number;
}

export type BatchPayload = BatchData;

export interface RecordBatchUntukTandaTangan {
  farmerName: string;
  commodityName: string;
  weightKg: number;
  grade: string;
  isOrganic: boolean;
  pemilikId?: number | null;
}

export interface HasilTandaTanganBatch {
  signature: string;
  keyId: string;
}

const DEFAULT_KEY_ID = "ed25519-v1";

function normalisasiPem(raw: string): string {
  return raw.trim().replace(/\\n/g, "\n");
}

export function generateQCAgentKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  return { publicKey, privateKey };
}

export function ambilKeyIdAktif(): string {
  const envKeyId = process.env.ED25519_ACTIVE_KEY_ID?.trim();
  return envKeyId && envKeyId.length > 0 && envKeyId !== "undefined"
    ? envKeyId
    : DEFAULT_KEY_ID;
}

export function apakahKeyIdDicabut(keyId: string): boolean {
  const rawRevoked = process.env.ED25519_REVOKED_KEY_IDS?.trim();
  if (!rawRevoked || rawRevoked === "undefined") return false;
  const daftarDicabut = rawRevoked
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return daftarDicabut.includes(keyId);
}

function ambilKunciPrivatAktif(privateKeyPemOverride?: string): crypto.KeyObject {
  const sumberPem = privateKeyPemOverride ?? process.env.ED25519_PRIVATE_KEY_PEM;
  if (!sumberPem || !sumberPem.trim()) {
    throw new Error(
      "Kunci privat Ed25519 (ED25519_PRIVATE_KEY_PEM) belum dikonfigurasi."
    );
  }
  return crypto.createPrivateKey(normalisasiPem(sumberPem));
}

function ambilPetaKunciPublikRotasi(): Record<string, string> {
  const rawJson = process.env.ED25519_PUBLIC_KEYS_JSON;
  if (!rawJson || !rawJson.trim()) return {};
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Format ED25519_PUBLIC_KEYS_JSON tidak valid.");
  }
  const hasil: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "string" && v.trim()) {
      hasil[k] = normalisasiPem(v);
    }
  }
  return hasil;
}

function ambilKunciPublikUntukVerifikasi(
  keyId?: string,
  publicKeyPemOverride?: string
): crypto.KeyObject | null {
  if (publicKeyPemOverride && publicKeyPemOverride.trim()) {
    return crypto.createPublicKey(normalisasiPem(publicKeyPemOverride));
  }

  const targetKeyId = keyId?.trim() || ambilKeyIdAktif();
  if (apakahKeyIdDicabut(targetKeyId)) {
    return null;
  }

  const petaRotasi = ambilPetaKunciPublikRotasi();
  if (petaRotasi[targetKeyId]) {
    return crypto.createPublicKey(petaRotasi[targetKeyId]);
  }

  const activeKeyId = ambilKeyIdAktif();
  if (targetKeyId === activeKeyId) {
    if (process.env.ED25519_PUBLIC_KEY_PEM?.trim()) {
      return crypto.createPublicKey(
        normalisasiPem(process.env.ED25519_PUBLIC_KEY_PEM)
      );
    }
    if (process.env.ED25519_PRIVATE_KEY_PEM?.trim()) {
      const privKey = crypto.createPrivateKey(
        normalisasiPem(process.env.ED25519_PRIVATE_KEY_PEM)
      );
      return crypto.createPublicKey(privKey);
    }
  }

  return null;
}

/**
 * Menyusun payload kanonik dengan urutan properti deterministik untuk
 * penandatanganan & verifikasi entitas BatchPanen di basis data.
 */
export function bangunPayloadBatchKanonik(
  record: RecordBatchUntukTandaTangan
): BatchData {
  return {
    farmerName: record.farmerName,
    commodityName: record.commodityName.replace(/ /g, "_"),
    weightKg: Number(record.weightKg),
    grade: record.grade,
    isOrganic: Boolean(record.isOrganic),
    pemilikId: record.pemilikId ?? null,
  };
}

export function signBatchData(
  payload: BatchData,
  privateKeyPem?: string
): string {
  const activeKeyId = ambilKeyIdAktif();
  if (!privateKeyPem && apakahKeyIdDicabut(activeKeyId)) {
    throw new Error(
      `Kunci aktif '${activeKeyId}' telah dicabut (revoked) dan tidak boleh digunakan menandatangani data.`
    );
  }
  const key = ambilKunciPrivatAktif(privateKeyPem);
  const dataString = JSON.stringify(payload);
  const signature = crypto.sign(null, Buffer.from(dataString, "utf-8"), key);
  return signature.toString("base64");
}

export function verifyBatchSignature(
  payload: BatchData,
  signatureBase64: string,
  publicKeyPem?: string,
  keyId?: string
): boolean {
  if (!signatureBase64 || typeof signatureBase64 !== "string") return false;
  try {
    const key = ambilKunciPublikUntukVerifikasi(keyId, publicKeyPem);
    if (!key) return false;
    const sigBuffer = Buffer.from(signatureBase64, "base64");
    if (sigBuffer.length !== 64) return false;
    const dataString = JSON.stringify(payload);
    return crypto.verify(
      null,
      Buffer.from(dataString, "utf-8"),
      key,
      sigBuffer
    );
  } catch {
    return false;
  }
}

export function tandatanganiBatchRecord(
  record: RecordBatchUntukTandaTangan
): HasilTandaTanganBatch {
  const keyId = ambilKeyIdAktif();
  const payload = bangunPayloadBatchKanonik(record);
  const signature = signBatchData(payload);
  return { signature, keyId };
}

export function verifikasiBatchRecord(
  record: RecordBatchUntukTandaTangan & {
    signature?: string | null;
    keyId?: string | null;
  }
): boolean {
  if (!record.signature) return false;
  const targetKeyId = record.keyId || DEFAULT_KEY_ID;
  if (apakahKeyIdDicabut(targetKeyId)) return false;
  const payload = bangunPayloadBatchKanonik(record);
  return verifyBatchSignature(payload, record.signature, undefined, targetKeyId);
}

// Alias fungsi untuk komponen UI & Server Actions
export const buatTandaTanganBatch = signBatchData;
export const verifikasiTandaTanganBatch = verifyBatchSignature;
