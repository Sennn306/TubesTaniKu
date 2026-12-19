import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { bacaSesi } from "@/lib/sesi";
import { bolehKelolaQualityCheck } from "@/lib/rbac";
import { keluar } from "@/app/masuk/actions";

export const metadata: Metadata = {
  title: "Portal Agen QC | TaniKu",
  description:
    "Panel pencatatan dan verifikasi kualitas hasil panen oleh Agen QC Desa.",
};

async function PelindungPeranQC({ children }: { children: React.ReactNode }) {
  const sesi = await bacaSesi();
  if (!sesi) {
    redirect("/masuk");
  }

  if (!bolehKelolaQualityCheck(sesi.role)) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <Navbar />
        <main id="konten" className="flex-1 mx-auto max-w-xl w-full p-4 py-12">
          <div
            role="alert"
            className="bg-white p-6 rounded-xl border border-red-200 shadow-sm text-center"
          >
            <h1 className="text-xl font-bold text-red-700">
              403 — Akses Portal QC Ditolak
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Akun Anda (<strong>{sesi.email}</strong>) berperan sebagai{" "}
              <strong>{sesi.role}</strong>. Portal inspeksi mutu hanya dapat
              diakses oleh petugas <strong>QC</strong> atau{" "}
              <strong>ADMIN</strong>.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition"
              >
                Kembali ke Katalog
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

  return <>{children}</>;
}

export default function QCLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
          Memverifikasi hak akses Portal QC...
        </div>
      }
    >
      <PelindungPeranQC>{children}</PelindungPeranQC>
    </Suspense>
  );
}
