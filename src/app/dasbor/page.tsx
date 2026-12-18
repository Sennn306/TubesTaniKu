import { Suspense } from "react";
import { sesiWajib } from "@/lib/dal";
import { daftarItemMilik } from "@/lib/layanan/item";
import { FormHapusItem } from "./form-hapus-item";

export default function HalamanDasbor() {
  return (
    <main id="konten" className="mx-auto max-w-6xl p-4">
      <h1 className="text-3xl font-bold">Item Saya</h1>
      <Suspense fallback={<p className="mt-4">Memuat item Anda...</p>}>
        <DaftarMilik />
      </Suspense>
    </main>
  );
}

async function DaftarMilik() {
  const p = await sesiWajib(); // tanpa sesi: ke /masuk
  const items = await daftarItemMilik(p); // ADMIN melihat semua item
  if (items.length === 0) return <p className="mt-4">Belum ada item.</p>;
  return (
    <ul className="mt-4 space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center justify-between rounded border p-3"
        >
          <span>
            {item.farmerName} — {item.commodityName} ({item.weightKg} kg)
          </span>
          <FormHapusItem id={item.id} />
        </li>
      ))}
    </ul>
  );
}
