import { NextRequest } from "next/server";
import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { problemResponse } from "@/lib/api-problem";

/**
 * GET /api/v1/cuaca
 * Mengambil informasi cuaca terkini dari layanan eksternal tanpa caching.
 */
export async function GET(request: NextRequest) {
  const cuaca = await ambilCuaca();
  if (!cuaca) {
    return problemResponse({
      type: "https://taniku.local/problems/service-unavailable",
      title: "Service Unavailable",
      status: 503,
      detail: "Layanan cuaca belum dapat dihubungi. Coba lagi beberapa saat.",
      instance: request.nextUrl.pathname,
    });
  }

  return Response.json(cuaca, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
