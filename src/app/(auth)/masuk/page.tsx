import Link from "next/link";
import { FormMasuk } from "./form-masuk";

export default function HalamanMasuk() {
  return (
    <main id="konten" className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-2xl font-bold">Masuk</h1>
      <FormMasuk />
      <p className="mt-4 text-center text-sm">
        Belum punya akun?{" "}
        <Link href="/daftar" className="text-blue-700 underline">
          Daftar
        </Link>
      </p>
    </main>
  );
}
