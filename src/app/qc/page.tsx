import Link from "next/link";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BadgeGrade from "@/components/BadgeGrade";
import FormQualityCheck from "@/components/FormQualityCheck";
import { ambilDaftarBatchDenganQC } from "@/lib/data";
import { bacaSesi } from "@/lib/sesi";
import { bolehKelolaQualityCheck, bolehTambahBatch } from "@/lib/rbac";
import { verifikasiBatchRecord } from "@/lib/batchSigner";
import { buatAadPayoutBatch, dekripsiPayoutBatch } from "@/lib/aeadCipher";
import { hapusQualityCheck } from "@/app/katalog/ulasan-actions";
import { keluar } from "@/app/masuk/actions";

export default async function QCPage() {
  const sesi = await bacaSesi();
  if (!sesi) redirect("/masuk");
  if (!bolehKelolaQualityCheck(sesi.role)) {
    redirect("/");
  }

  const daftarBatch = await ambilDaftarBatchDenganQC();

  const totalBatch = daftarBatch.length;
  const totalTerverifikasiEd25519 = daftarBatch.filter((b) =>
    verifikasiBatchRecord(b)
  ).length;
  const totalBelumInspeksi = daftarBatch.filter(
    (b) => b.qualityChecks.length === 0
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main id="konten" className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        <header className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Panel Inspeksi Mutu Micro-Hub (PostgreSQL &amp; Kriptografi)
                </span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                Portal Agen Quality Control (QC)
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Petugas aktif: <strong>{sesi.name}</strong> ({sesi.email}) •{" "}
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                  {sesi.role}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {bolehTambahBatch(sesi.role) && (
                <Link
                  href="/katalog/tambah"
                  className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition"
                >
                  + Tambah Batch Panen
                </Link>
              )}
              <form action={keluar}>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition"
                >
                  Keluar Sesi
                </button>
              </form>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
            <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
              <dt className="text-xs font-medium text-slate-500">
                Total Batch Terdaftar
              </dt>
              <dd className="mt-1 text-2xl font-bold text-slate-900">
                {totalBatch}
              </dd>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3.5 border border-emerald-200">
              <dt className="text-xs font-medium text-emerald-700">
                Signature Ed25519 Valid
              </dt>
              <dd className="mt-1 text-2xl font-bold text-emerald-900">
                {totalTerverifikasiEd25519} / {totalBatch}
              </dd>
            </div>
            <div className="rounded-lg bg-amber-50 p-3.5 border border-amber-200">
              <dt className="text-xs font-medium text-amber-800">
                Menunggu Inspeksi QC
              </dt>
              <dd className="mt-1 text-2xl font-bold text-amber-900">
                {totalBelumInspeksi}
              </dd>
            </div>
          </dl>
        </header>

        <section aria-labelledby="antrean-qc-heading" className="space-y-6">
          <h2 id="antrean-qc-heading" className="text-xl font-bold text-slate-900">
            Daftar Batch Panen &amp; Verifikasi Mutu
          </h2>

          {daftarBatch.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              Belum ada batch panen di basis data untuk diinspeksi.
            </div>
          ) : (
            daftarBatch.map((batch) => {
              const namaKomoditas = batch.commodityName.replace(/_/g, " ");
              const signatureValid = verifikasiBatchRecord(batch);

              let payoutTerdekripsi: string | null = null;
              let payoutGagalDekripsi = false;
              if (batch.encryptedFarmerPayout) {
                try {
                  payoutTerdekripsi = dekripsiPayoutBatch(
                    batch.encryptedFarmerPayout,
                    batch.id,
                    batch.pemilikId
                  );
                } catch {
                  payoutTerdekripsi = null;
                  payoutGagalDekripsi = true;
                }
              }

              return (
                <article
                  key={batch.id}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-700">
                          Batch #{batch.id}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900">
                          {namaKomoditas} — {batch.farmerName}
                        </h3>
                        <BadgeGrade grade={batch.grade} />
                        {batch.isOrganic && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Organik
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Berat tercatat: <strong>{batch.weightKg} kg</strong> •
                        Terdaftar:{" "}
                        {new Date(batch.createdAt).toLocaleString("id-ID")}
                      </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-1.5">
                      <span
                        className={`inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold ${
                          signatureValid
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {signatureValid
                          ? `✓ Ed25519 Valid (${batch.keyId})`
                          : "⚠ Signature Ed25519 Tidak Valid"}
                      </span>
                      <Link
                        href={`/batch/${batch.id}`}
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Buka Halaman Detail Batch →
                      </Link>
                    </div>
                  </div>

                  {batch.encryptedFarmerPayout && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-700">
                          Verifikasi Rekening/Kontak Pencairan Petani (AES-256-GCM)
                        </span>
                        <span className="font-mono text-[11px] text-slate-600">
                          AAD: {buatAadPayoutBatch(batch.id, batch.pemilikId)}
                        </span>
                      </div>
                      {payoutGagalDekripsi ? (
                        <p
                          role="alert"
                          className="mt-1 font-semibold text-red-700"
                        >
                          Dekripsi ditolak (Fail-Closed): Integritas tag/AAD
                          tidak valid.
                        </p>
                      ) : (
                        <p className="mt-1 font-mono text-emerald-900">
                          {payoutTerdekripsi}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <h4 className="text-sm font-semibold text-slate-800">
                      Riwayat Inspeksi Mutu ({batch.qualityChecks.length})
                    </h4>

                    {batch.qualityChecks.length === 0 ? (
                      <p className="mt-1 text-xs italic text-amber-700">
                        Belum ada catatan inspeksi untuk batch ini. Silakan isi
                        formulir di bawah.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {batch.qualityChecks.map((qc) => (
                          <li
                            key={qc.id}
                            className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                          >
                            <div className="flex justify-between font-semibold text-slate-900">
                              <span>{qc.inspectorName}</span>
                              <span className="text-emerald-700">
                                Skor: {qc.score}/5
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700">{qc.notes}</p>
                            <div className="mt-2 flex justify-between items-center text-[11px] text-slate-500">
                              <span>
                                {new Date(qc.checkedAt).toLocaleString("id-ID")}
                              </span>
                              <form
                                action={hapusQualityCheck.bind(
                                  null,
                                  qc.id,
                                  batch.id
                                )}
                              >
                                <button
                                  type="submit"
                                  className="font-semibold text-red-600 hover:text-red-800 underline"
                                >
                                  Hapus Inspeksi
                                </button>
                              </form>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <details
                      className="mt-3"
                      open={batch.qualityChecks.length === 0}
                    >
                      <summary className="cursor-pointer text-xs font-semibold text-emerald-700 hover:text-emerald-800">
                        {batch.qualityChecks.length === 0
                          ? "Formulir Inspeksi Baru"
                          : "+ Tambah Catatan Inspeksi Lainnya"}
                      </summary>
                      <FormQualityCheck
                        batchId={batch.id}
                        defaultInspectorName={sesi.name}
                      />
                    </details>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
