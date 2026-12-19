import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FormBatchPanen from "@/components/FormBatchPanen";
import { bacaSesi } from "@/lib/sesi";
import { bolehTambahBatch } from "@/lib/rbac";
import { keluar } from "@/app/masuk/actions";

export const metadata: Metadata = {
  title: "Tambah Batch Panen | TubesTaniKu",
};

export default async function HalamanTambahBatch() {
  const sesi = await bacaSesi();
  if (!sesi) redirect("/masuk");

  if (!bolehTambahBatch(sesi.role)) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main id="konten" className="flex-1 mx-auto max-w-xl w-full p-4 py-12">
          <div
            role="alert"
            className="bg-white p-6 rounded-xl border border-red-200 shadow-sm text-center"
          >
            <h1 className="text-xl font-bold text-red-700">
              403 — Akses Ditolak
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Akun Anda (<strong>{sesi.email}</strong>) memiliki peran{" "}
              <strong>{sesi.role}</strong>. Hanya pengguna dengan peran{" "}
              <strong>PETANI</strong> atau <strong>ADMIN</strong> yang dapat
              mendaftarkan batch panen baru.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/qc"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition"
              >
                Buka Portal QC
              </Link>
              <form action={keluar}>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Keluar
                </button>
              </form>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main id="konten" className="flex-1 mx-auto max-w-2xl w-full p-4 py-8">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Tambah Batch Panen Baru
          </h1>
          <div className="mt-2 mb-6 flex items-center justify-between text-sm text-slate-600 border-b border-slate-100 pb-3">
            <p>
              Masuk sebagai:{" "}
              <strong className="text-slate-800">{sesi.email}</strong>{" "}
              <span className="ml-1 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                {sesi.role}
              </span>
            </p>
            <form action={keluar}>
              <button
                type="submit"
                className="text-red-600 hover:text-red-800 font-medium underline"
              >
                Keluar
              </button>
            </form>
          </div>
          <FormBatchPanen />
        </div>
      </main>
      <Footer />
    </div>
  );
}
