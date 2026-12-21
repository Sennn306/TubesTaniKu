import { ambilCuaca } from "@/lib/eksternal/cuaca";

/**
 * Server Component async untuk menampilkan suhu terkini di sekitar area micro-hub.
 * Tidak di-cache agar selalu mengambil kondisi cuaca terbaru saat render.
 */
export default async function KartuCuaca() {
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p
        role="status"
        className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 mb-6"
      >
        Data suhu area micro-hub belum tersedia. Katalog tetap dapat digunakan.
      </p>
    );
  }

  const jamWib = cuaca.waktu.includes("T")
    ? cuaca.waktu.split("T")[1].slice(0, 5)
    : cuaca.waktu;

  return (
    <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-900 mb-6">
      Suhu di sekitar micro-hub:{" "}
      <span className="font-semibold">{cuaca.suhuC} °C</span> (data pukul{" "}
      {jamWib} WIB, sumber Open-Meteo)
    </p>
  );
}
