import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export default function LoadingKatalog() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main
        aria-busy="true"
        className="flex-1 max-w-6xl w-full mx-auto px-4 py-8"
      >
        <p className="sr-only">Memuat katalog…</p>

        <div className="mb-8 space-y-3 animate-pulse">
          <div className="h-8 w-2/3 max-w-md rounded bg-slate-200" />
          <div className="h-4 w-1/2 max-w-sm rounded bg-slate-200" />
        </div>

        <div className="mb-4 h-6 w-56 rounded bg-slate-200 animate-pulse" />
        <div className="mb-6 h-10 w-full max-w-md rounded-lg bg-slate-200 animate-pulse" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
            >
              <div className="h-5 w-2/3 rounded bg-slate-200" />
              <div className="h-4 w-1/2 rounded bg-slate-200" />
              <div className="h-4 w-1/3 rounded bg-slate-200" />
              <div className="pt-2 flex gap-2">
                <div className="h-6 w-20 rounded bg-slate-200" />
                <div className="h-6 w-16 rounded bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
