import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ambilBatch } from "@/lib/data";
import { bacaSesi } from "@/lib/sesi";
import {
  bolehAksesDataSensitifBatch,
  bolehKelolaQualityCheck,
  bolehMutasiBatch,
} from "@/lib/rbac";
import { hapusBatchPanen } from "@/app/batch/actions";
import { hapusQualityCheck } from "@/app/katalog/ulasan-actions";
import FormQualityCheck from "@/components/FormQualityCheck";
import { verifikasiBatchRecord } from "@/lib/batchSigner";
import { buatAadPayoutBatch, dekripsiPayoutBatch } from "@/lib/aeadCipher";
import { ambilInfoCuacaPascapanen } from "@/lib/cuaca-microhub";

function SkeletonCuacaPascapanen() {
  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="Memuat telemetri cuaca pascapanen"
      className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm animate-pulse"
    >
      <div className="h-4 w-56 rounded bg-slate-200 mb-3"></div>
      <div className="h-3 w-full rounded bg-slate-100 mb-2"></div>
      <div className="h-3 w-3/4 rounded bg-slate-100"></div>
      <span className="sr-only">
        Memuat data cuaca micro-hub dari Open-Meteo...
      </span>
    </section>
  );
}

async function PanelCuacaPascapanen({ komoditas }: { komoditas: string }) {
  const info = await ambilInfoCuacaPascapanen(komoditas);

  return (
    <section
      aria-labelledby="cuaca-pascapanen-heading"
      className="mt-6 rounded-xl border border-sky-200 bg-sky-50/70 p-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2
            id="cuaca-pascapanen-heading"
            className="text-base font-bold text-slate-900"
          >
            Rekomendasi Penyimpanan Pascapanen ({info.lokasi})
          </h2>
          <p className="text-xs text-slate-600">
            Integrasi layanan cuaca:{" "}
            <strong>
              {info.sumber === "open-meteo"
                ? "Open-Meteo Live API"
                : "Standar Fallback Micro-Hub"}
            </strong>
          </p>
        </div>

        {info.sumber === "open-meteo" ? (
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-md bg-white px-2.5 py-1 text-sky-900 border border-sky-200">
              Suhu: {info.suhuCelsius}°C
            </span>
            <span className="rounded-md bg-white px-2.5 py-1 text-sky-900 border border-sky-200">
              Kelembapan: {info.kelembapanPersen}%
            </span>
            <span className="rounded-md bg-sky-100 px-2.5 py-1 text-sky-900">
              {info.kondisiCuaca}
            </span>
          </div>
        ) : (
          <span className="self-start rounded-md bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
            Mode Fallback Aktif
          </span>
        )}
      </div>

      <p className="mt-3 text-sm text-slate-800 leading-relaxed">
        {info.rekomendasiPenyimpanan}
      </p>

      {info.catatanFallback && (
        <p className="mt-2 text-xs text-amber-800">{info.catatanFallback}</p>
      )}
    </section>
  );
}

export default async function DetailBatchPanen({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ id: rawId }, query] = await Promise.all([params, searchParams]);
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [batch, sesi] = await Promise.all([ambilBatch(id), bacaSesi()]);
  if (!batch) notFound();

  const namaKomoditas = batch.commodityName.replace(/_/g, " ");
  const statusIntegritas = verifikasiBatchRecord(batch);

  const berhakLihatDataSensitif = bolehAksesDataSensitifBatch(
    sesi,
    batch.pemilikId
  );
  const berhakKelolaQC = sesi ? bolehKelolaQualityCheck(sesi.role) : false;
  const berhakHapusBatch = sesi
    ? bolehMutasiBatch(sesi, batch.pemilikId)
    : false;

  let payoutTerdekripsi: string | null = null;
  let galatDekripsiPayout = false;

  if (batch.encryptedFarmerPayout && berhakLihatDataSensitif) {
    try {
      payoutTerdekripsi = dekripsiPayoutBatch(
        batch.encryptedFarmerPayout,
        batch.id,
        batch.pemilikId
      );
    } catch {
      // Fail-closed: jangan pernah menampilkan data korup atau parsial
      payoutTerdekripsi = null;
      galatDekripsiPayout = true;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main id="konten" className="flex-1 mx-auto max-w-3xl w-full p-4 py-8">
        <Link
          href="/"
          className="inline-flex items-center text-sm font-semibold text-emerald-700 hover:underline mb-4"
        >
          ← Kembali ke Katalog
        </Link>

        {query.status === "created" && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
          >
            Batch panen berhasil disimpan, ditandatangani secara digital
            (Ed25519), dan diamankan di basis data.
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex justify-between items-start gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                {batch.farmerName}
              </h1>
              <p className="mt-1 text-slate-600">
                Komoditas:{" "}
                <span className="font-semibold text-slate-800">
                  {namaKomoditas}
                </span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">
                ID: #{batch.id}
              </span>
              <span
                className={`text-xs px-2 py-1 rounded font-semibold ${
                  statusIntegritas
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {statusIntegritas
                  ? `✓ Terverifikasi Ed25519 (${batch.keyId})`
                  : "⚠ Tanda Tangan Tidak Valid"}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="rounded bg-green-100 px-2.5 py-1 text-green-800 font-medium">
              Berat: {batch.weightKg} kg
            </span>
            <span className="rounded bg-blue-100 px-2.5 py-1 text-blue-800 font-medium">
              Grade: {batch.grade.replace(/_/g, " ")}
            </span>
            {batch.isOrganic && (
              <span className="rounded bg-emerald-100 px-2.5 py-1 text-emerald-800 font-medium">
                Organik
              </span>
            )}
          </div>

          {batch.encryptedFarmerPayout && (
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  Data Pencairan &amp; Kontak Petani (AES-256-GCM)
                </span>
                <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-xs text-slate-700">
                  AAD: {buatAadPayoutBatch(batch.id, batch.pemilikId)}
                </span>
              </div>

              {!berhakLihatDataSensitif ? (
                <p className="mt-1.5 text-xs text-slate-600">
                  Terlindungi enkripsi terautentikasi. Masuk sebagai petani
                  pemilik batch, petugas QC, atau Admin untuk mendekripsi data
                  ini.
                </p>
              ) : galatDekripsiPayout ? (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-semibold text-red-700"
                >
                  Dekripsi ditolak (Fail-Closed): Tag autentikasi, AAD, atau
                  kunci enkripsi tidak valid.
                </p>
              ) : (
                <p className="mt-1.5 font-mono text-sm text-emerald-900">
                  {payoutTerdekripsi}
                </p>
              )}
            </div>
          )}
        </div>

        <Suspense fallback={<SkeletonCuacaPascapanen />}>
          <PanelCuacaPascapanen komoditas={batch.commodityName} />
        </Suspense>

        <h2 className="mt-8 text-xl font-bold text-slate-900">
          Riwayat Inspeksi Mutu ({batch.qualityChecks.length})
        </h2>

        {batch.qualityChecks.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500 italic">
            Belum ada catatan inspeksi mutu untuk batch ini.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {batch.qualityChecks.map((qc) => (
              <li
                key={qc.id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex justify-between font-medium text-slate-900">
                  <span>{qc.inspectorName}</span>
                  <span className="text-emerald-700 font-bold">
                    Skor: {qc.score}/5
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                  {qc.notes}
                </p>
                <div className="mt-3 flex justify-between items-center text-xs text-slate-400 border-t border-slate-100 pt-2">
                  <span>{new Date(qc.checkedAt).toLocaleString("id-ID")}</span>
                  {berhakKelolaQC && (
                    <form
                      action={hapusQualityCheck.bind(null, qc.id, batch.id)}
                    >
                      <button
                        type="submit"
                        className="text-red-600 hover:text-red-800 font-medium underline"
                      >
                        Hapus Inspeksi
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {berhakKelolaQC ? (
          <FormQualityCheck
            batchId={batch.id}
            defaultInspectorName={sesi?.name ?? ""}
          />
        ) : (
          <p className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
            Catatan inspeksi mutu hanya dapat ditambahkan oleh petugas dengan
            peran <strong>QC</strong> atau <strong>ADMIN</strong>.
          </p>
        )}

        {berhakHapusBatch && (
          <div className="mt-8 border-t border-slate-200 pt-6">
            <form action={hapusBatchPanen.bind(null, batch.id)}>
              <button
                type="submit"
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition"
              >
                Hapus Batch Panen (Transaksional)
              </button>
            </form>
            <p className="mt-2 text-xs text-slate-500">
              * Menghapus batch panen akan menghapus seluruh catatan
              QualityCheck terkait secara atomik.
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
