import "server-only";
import crypto from "crypto";

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  tag: string;
  aad: string;
}

interface StoredCipherEnvelope {
  v: 1;
  iv: string;
  tag: string;
  ciphertext: string;
}

const HEX_KEY_256_REGEX = /^[0-9a-fA-F]{64}$/;
const HEX_REGEX = /^[0-9a-fA-F]+$/;
const GCM_IV_BYTES = 12;
const GCM_TAG_BYTES = 16;

function ambilKunciAes256(keyHexOverride?: string): Buffer {
  const secretKeyHex = (keyHexOverride ?? process.env.ENCRYPTION_KEY)?.trim();
  if (!secretKeyHex || !HEX_KEY_256_REGEX.test(secretKeyHex)) {
    throw new Error(
      "ENCRYPTION_KEY tidak valid atau belum dikonfigurasi (wajib 64 karakter hex / 256-bit)."
    );
  }
  return Buffer.from(secretKeyHex, "hex");
}

export function buatAadPayoutBatch(
  batchId: number,
  pemilikId: number | null | undefined
): string {
  if (!Number.isInteger(batchId) || batchId <= 0) {
    throw new Error("batchId tidak valid untuk pembentukan AAD.");
  }
  const ownerSegment =
    typeof pemilikId === "number" && Number.isInteger(pemilikId) && pemilikId > 0
      ? String(pemilikId)
      : "unassigned";
  return `batch:${batchId}:owner:${ownerSegment}`;
}

export function enkripsiData(
  plaintext: string,
  aadText: string,
  keyHexOverride?: string
): EncryptedPayload {
  if (!aadText) {
    throw new Error("AAD wajib disertakan untuk enkripsi AEAD.");
  }
  const key = ambilKunciAes256(keyHexOverride);
  const iv = crypto.randomBytes(GCM_IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: GCM_TAG_BYTES,
  });
  const aadBuffer = Buffer.from(aadText, "utf-8");
  cipher.setAAD(aadBuffer);

  let ciphertext = cipher.update(plaintext, "utf-8", "hex");
  ciphertext += cipher.final("hex");
  const tag = cipher.getAuthTag();

  return {
    ciphertext,
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    aad: aadText,
  };
}

export function dekripsiData(
  payload: EncryptedPayload,
  keyHexOverride?: string
): string {
  const key = ambilKunciAes256(keyHexOverride);

  if (
    !payload ||
    typeof payload.iv !== "string" ||
    typeof payload.tag !== "string" ||
    typeof payload.ciphertext !== "string" ||
    typeof payload.aad !== "string" ||
    !payload.aad
  ) {
    throw new Error("Format payload AEAD tidak lengkap.");
  }

  if (
    payload.iv.length !== GCM_IV_BYTES * 2 ||
    !HEX_REGEX.test(payload.iv) ||
    payload.tag.length !== GCM_TAG_BYTES * 2 ||
    !HEX_REGEX.test(payload.tag) ||
    (payload.ciphertext.length > 0 && !HEX_REGEX.test(payload.ciphertext)) ||
    payload.ciphertext.length % 2 !== 0
  ) {
    throw new Error("Parameter IV, Auth Tag, atau Ciphertext AEAD tidak valid.");
  }

  const iv = Buffer.from(payload.iv, "hex");
  const tag = Buffer.from(payload.tag, "hex");
  const aadBuffer = Buffer.from(payload.aad, "utf-8");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
    authTagLength: GCM_TAG_BYTES,
  });
  decipher.setAuthTag(tag);
  decipher.setAAD(aadBuffer);

  let plaintext = decipher.update(payload.ciphertext, "hex", "utf-8");
  plaintext += decipher.final("utf-8");
  return plaintext;
}

/**
 * Mengenkripsi informasi sensitif kontak/rekening payout petani dengan
 * AES-256-GCM dan mengikatnya ke konteks `batch:<batchId>:owner:<pemilikId>` (AAD).
 */
export function enkripsiPayoutBatch(
  plaintext: string,
  batchId: number,
  pemilikId: number | null | undefined
): string {
  const aad = buatAadPayoutBatch(batchId, pemilikId);
  const encrypted = enkripsiData(plaintext, aad);
  const envelope: StoredCipherEnvelope = {
    v: 1,
    iv: encrypted.iv,
    tag: encrypted.tag,
    ciphertext: encrypted.ciphertext,
  };
  return JSON.stringify(envelope);
}

/**
 * Mendekripsi informasi sensitif kontak/rekening payout petani secara fail-closed.
 * AAD selalu dihitung ulang dari `(batchId, pemilikId)` di sisi server sehingga
 * pemindahan ciphertext antar-batch atau manipulasi `pemilikId` pasti tertolak.
 */
export function dekripsiPayoutBatch(
  serializedEnvelope: string,
  batchId: number,
  pemilikId: number | null | undefined
): string {
  const parsed: unknown = JSON.parse(serializedEnvelope);
  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as StoredCipherEnvelope).v !== 1
  ) {
    throw new Error("Envelope ciphertext AEAD tidak dikenali.");
  }
  const env = parsed as StoredCipherEnvelope;
  const expectedAad = buatAadPayoutBatch(batchId, pemilikId);
  return dekripsiData({
    ciphertext: env.ciphertext,
    iv: env.iv,
    tag: env.tag,
    aad: expectedAad,
  });
}
