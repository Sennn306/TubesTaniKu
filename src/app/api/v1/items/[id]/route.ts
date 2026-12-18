import { z } from "zod";
import { ambilSesi } from "@/lib/dal";
import { hapusItemMilik } from "@/lib/layanan/item";

function problem(status: number, title: string, detail: string) {
  return Response.json(
    { type: "about:blank", title, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } }
  );
}

type Ctx = { params: Promise<{ id: string }> };
const IdItem = z.coerce.number().int().positive();

export async function DELETE(_req: Request, { params }: Ctx) {
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", "Silakan masuk terlebih dahulu.");
  }
  const id = IdItem.safeParse((await params).id);
  if (!id.success) {
    return problem(400, "Bad Request", "ID item tidak valid.");
  }
  if (!(await hapusItemMilik(p, id.data))) {
    // tidak ada atau milik orang lain: jawaban sama agar ID tidak terkonfirmasi
    return problem(404, "Not Found", "Item tidak ditemukan.");
  }
  return new Response(null, { status: 204 });
}
