"use client";

import { useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function ErrorKatalog({
  error,
  reset: retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error.digest]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main
        role="alert"
        className="flex-1 max-w-xl w-full mx-auto px-4 py-16 flex flex-col items-center justify-center text-center"
      >
        <div className="bg-white p-8 rounded-xl border border-red-200 shadow-sm space-y-4 w-full">
          <h1 className="text-2xl font-bold text-slate-900">
            Katalog gagal dimuat
          </h1>
          <p className="text-sm text-slate-600">
            Periksa koneksi Anda, lalu coba lagi.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => retry()}
              className="bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-emerald-800 transition-colors text-sm"
            >
              Coba lagi
            </button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
