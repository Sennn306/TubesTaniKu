import { keluar } from "@/app/masuk/actions";

export function TombolKeluar() {
  return (
    <form action={keluar}>
      <button type="submit" className="underline">
        Keluar
      </button>
    </form>
  );
}
