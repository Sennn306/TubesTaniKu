import {
  describe,
  test,
  expect,
  beforeAll,
  afterEach,
} from "vitest";
import {
  generateQCAgentKeyPair,
  signBatchData,
  verifyBatchSignature,
  tandatanganiBatchRecord,
  verifikasiBatchRecord,
  type BatchData,
} from "../src/lib/batchSigner";

describe("TaniKu - Cryptographic Batch Verification Tests (Ed25519)", () => {
  let keyPairV1: { publicKey: string; privateKey: string };
  let keyPairV2: { publicKey: string; privateKey: string };
  let sampleBatch: BatchData;

  const originalEnv = {
    activeKeyId: process.env.ED25519_ACTIVE_KEY_ID,
    privPem: process.env.ED25519_PRIVATE_KEY_PEM,
    pubPem: process.env.ED25519_PUBLIC_KEY_PEM,
    pubJson: process.env.ED25519_PUBLIC_KEYS_JSON,
    revoked: process.env.ED25519_REVOKED_KEY_IDS,
  };

  beforeAll(() => {
    keyPairV1 = generateQCAgentKeyPair();
    keyPairV2 = generateQCAgentKeyPair();
    sampleBatch = {
      batchId: "BATCH-20261013-001",
      farmerId: "FARMER-BUDI-01",
      hubId: "HUB-SUKAMAJU-01",
      farmerName: "Budi Santoso",
      commodityName: "Cabai_Merah",
      grade: "GRADE_A",
      weightKg: 10.5,
      timestamp: 1760361000,
    };
  });

  afterEach(() => {
    const restore = (key: string, val: string | undefined) => {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    };
    restore("ED25519_ACTIVE_KEY_ID", originalEnv.activeKeyId);
    restore("ED25519_PRIVATE_KEY_PEM", originalEnv.privPem);
    restore("ED25519_PUBLIC_KEY_PEM", originalEnv.pubPem);
    restore("ED25519_PUBLIC_KEYS_JSON", originalEnv.pubJson);
    restore("ED25519_REVOKED_KEY_IDS", originalEnv.revoked);
  });

  test("1. Pembuatan dan verifikasi tanda tangan digital valid", () => {
    const signature = signBatchData(sampleBatch, keyPairV1.privateKey);
    const isValid = verifyBatchSignature(
      sampleBatch,
      signature,
      keyPairV1.publicKey
    );
    expect(isValid).toBe(true);
  });

  test("2. Penolakan verifikasi jika data batch dimodifikasi", () => {
    const signature = signBatchData(sampleBatch, keyPairV1.privateKey);
    const tamperedBatch = { ...sampleBatch, weightKg: 99.9 };
    const isValid = verifyBatchSignature(
      tamperedBatch,
      signature,
      keyPairV1.publicKey
    );
    expect(isValid).toBe(false);
  });

  test("3. Penolakan verifikasi jika tanda tangan digital rusak", () => {
    const signature = signBatchData(sampleBatch, keyPairV1.privateKey);
    const corruptedSignature = signature.slice(0, -4) + "AAAA";
    const isValid = verifyBatchSignature(
      sampleBatch,
      corruptedSignature,
      keyPairV1.publicKey
    );
    expect(isValid).toBe(false);
  });

  test("4. Penolakan verifikasi jika kunci publik tidak sesuai", () => {
    const signature = signBatchData(sampleBatch, keyPairV1.privateKey);
    const isValid = verifyBatchSignature(
      sampleBatch,
      signature,
      keyPairV2.publicKey
    );
    expect(isValid).toBe(false);
  });

  test("5. Rotasi & pencabutan keyId: batch lama tetap valid saat rotasi dan tertolak saat keyId dicabut", () => {
    process.env.ED25519_ACTIVE_KEY_ID = "ed25519-v1";
    process.env.ED25519_PRIVATE_KEY_PEM = keyPairV1.privateKey;
    process.env.ED25519_PUBLIC_KEY_PEM = keyPairV1.publicKey;
    process.env.ED25519_REVOKED_KEY_IDS = "";

    const record = {
      farmerName: "Budi Santoso",
      commodityName: "Cabai_Merah",
      weightKg: 120,
      grade: "GRADE_A",
      isOrganic: true,
      pemilikId: 1,
    };

    const signedV1 = tandatanganiBatchRecord(record);
    expect(signedV1.keyId).toBe("ed25519-v1");

    // Rotasi ke ed25519-v2 sementara kunci publik v1 tetap disimpan di keyring JSON
    process.env.ED25519_ACTIVE_KEY_ID = "ed25519-v2";
    process.env.ED25519_PRIVATE_KEY_PEM = keyPairV2.privateKey;
    process.env.ED25519_PUBLIC_KEY_PEM = keyPairV2.publicKey;
    process.env.ED25519_PUBLIC_KEYS_JSON = JSON.stringify({
      "ed25519-v1": keyPairV1.publicKey,
      "ed25519-v2": keyPairV2.publicKey,
    });

    expect(verifikasiBatchRecord({ ...record, ...signedV1 })).toBe(true);

    // Pencabutan (revocation) kunci ed25519-v1 wajib menolak verifikasi (fail-closed)
    process.env.ED25519_REVOKED_KEY_IDS = "ed25519-v1";
    expect(verifikasiBatchRecord({ ...record, ...signedV1 })).toBe(false);
  });

  test("6. Penolakan penandatanganan jika keyId aktif masuk daftar pencabutan (revoked)", () => {
    process.env.ED25519_ACTIVE_KEY_ID = "ed25519-v1";
    process.env.ED25519_PRIVATE_KEY_PEM = keyPairV1.privateKey;
    process.env.ED25519_REVOKED_KEY_IDS = "ed25519-v1";

    expect(() => signBatchData(sampleBatch)).toThrow(/dicabut/);
  });

  test("7. Fail-closed ketika kunci privat Ed25519 belum dikonfigurasi", () => {
    delete process.env.ED25519_PRIVATE_KEY_PEM;
    expect(() => signBatchData(sampleBatch)).toThrow(/ED25519_PRIVATE_KEY_PEM/);
  });
});
