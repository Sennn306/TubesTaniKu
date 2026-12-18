import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";

function problem(status: number, title: string, detail: string) {
  return Response.json(
    { type: "about:blank", title, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } }
  );
}

export async function GET() {
  const p = await ambilSesi();
  if (!p) {
    return problem(401, "Unauthorized", "Silakan masuk terlebih dahulu.");
  }
  if (!boleh(p, "pengguna:lihat")) {
    return problem(403, "Forbidden", "Peran Anda tidak memiliki izin ini.");
  }
  const data = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true }, // DTO minimal
    orderBy: { createdAt: "asc" },
  });
  return Response.json({ data });
}
