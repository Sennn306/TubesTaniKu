import Link from "next/link";
import { FormDaftar } from "./form-daftar";

export default function HalamanDaftar() {
  return (
    <main id="konten" className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-2xl font-bold">Daftar</h1>
      <FormDaftar />
      <p className="mt-4 text-center text-sm">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="text-blue-700 underline">
          Masuk
        </Link>
      </p>
    </main>
  );
}
