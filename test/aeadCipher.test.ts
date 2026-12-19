import crypto from "node:crypto";
import { describe, test, expect, beforeEach, afterAll } from "vitest";
import {
  enkripsiData,
  dekripsiData,
  enkripsiPayoutBatch,
  dekripsiPayoutBatch,
} from "../src/lib/aeadCipher";

describe("Pengujian Kriptografi AEAD (AES-256-GCM)", () => {
  const originalEnvKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
  });

  afterAll(() => {
    if (originalEnvKey === undefined) {
      delete process.env.ENCRYPTION_KEY;
    } else {
      process.env.ENCRYPTION_KEY = originalEnvKey;
    }
  });

  test("1. Dekripsi payload valid berhasil", () => {
    const data = "Catatan Rahasia Inspeksi Mutu Batch 105";
    const aad = "batch:105:owner:1";
    const result = enkripsiData(data, aad);
    const decrypted = dekripsiData(result);
    expect(decrypted).toBe(data);
  });

  test("2. Penolakan dekripsi jika ciphertext dimodifikasi", () => {
    const data = "Data Panen Organik";
    const aad = "batch:200:owner:1";
    const result = enkripsiData(data, aad);
    const modifiedCiphertext =
      result.ciphertext.slice(0, -2) +
      (result.ciphertext.endsWith("00") ? "11" : "00");
    const corruptedPayload = { ...result, ciphertext: modifiedCiphertext };
    expect(() => dekripsiData(corruptedPayload)).toThrow();
  });

  test("3. Penolakan dekripsi jika Authentication Tag dimodifikasi", () => {
    const data = "Data Panen Organik";
    const aad = "batch:200:owner:1";
    const result = enkripsiData(data, aad);
    const modifiedTag =
      result.tag.slice(0, -2) + (result.tag.endsWith("00") ? "11" : "00");
    const corruptedPayload = { ...result, tag: modifiedTag };
    expect(() => dekripsiData(corruptedPayload)).toThrow();
  });

  test("4. Penolakan dekripsi jika kunci dekripsi salah", () => {
    const data = "Data Panen Organik";
    const aad = "batch:200:owner:1";
    const result = enkripsiData(data, aad);
    const wrongKey = crypto.randomBytes(32).toString("hex");
    expect(() => dekripsiData(result, wrongKey)).toThrow();
  });

  test("5. Penolakan dekripsi jika AAD langsung pada payload dimanipulasi", () => {
    const data = "Rekening Payout Petani";
    const result = enkripsiData(data, "batch:10:owner:1");
    expect(() =>
      dekripsiData({ ...result, aad: "batch:10:owner:999" })
    ).toThrow();
  });

  test("6. Penolakan dekripsi (fail-closed) jika konteks AAD batchId atau pemilikId berubah", () => {
    const infoPayout = "BRI-SIMULASI 0001-01-000101-50-1 a.n. Budi Santoso";
    const envelope = enkripsiPayoutBatch(infoPayout, 10, 7);

    expect(dekripsiPayoutBatch(envelope, 10, 7)).toBe(infoPayout);
    expect(() => dekripsiPayoutBatch(envelope, 11, 7)).toThrow();
    expect(() => dekripsiPayoutBatch(envelope, 10, 8)).toThrow();
  });

  test("7. Fail-closed jika ENCRYPTION_KEY hilang atau bukan hex 256-bit valid", () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => enkripsiData("Rahasia", "batch:1:owner:1")).toThrow(
      /ENCRYPTION_KEY/
    );

    process.env.ENCRYPTION_KEY = "kunci-pendek-tidak-valid";
    expect(() => enkripsiData("Rahasia", "batch:1:owner:1")).toThrow(
      /ENCRYPTION_KEY/
    );
  });
});
