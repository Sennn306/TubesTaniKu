const targetUrl = process.argv[2] ?? "http://localhost:3000";

function formatNilai(nilai) {
  return nilai === null || nilai === "" ? "<tidak ada>" : nilai;
}

async function main() {
  let response;
  try {
    response = await fetch(targetUrl, { redirect: "manual" });
  } catch (error) {
    console.error(
      `[FAIL] Gagal menghubungi ${targetUrl}: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
    return;
  }

  const headers = response.headers;
  const csp = headers.get("content-security-policy");
  const xcto = headers.get("x-content-type-options");
  const referrer = headers.get("referrer-policy");
  const permissions = headers.get("permissions-policy");
  const poweredBy = headers.get("x-powered-by");

  const cek = [
    {
      nama: "content-security-policy",
      nilai: csp,
      lulus:
        Boolean(csp) &&
        csp.includes("default-src 'self'") &&
        csp.includes("object-src 'none'") &&
        csp.includes("frame-ancestors 'none'"),
      catatan: !csp
        ? "Header CSP tidak ditemukan."
        : csp.includes("'unsafe-eval'")
          ? "Catatan: 'unsafe-eval' terdeteksi (hanya boleh aktif saat NODE_ENV=development)."
          : "Memuat default-src 'self', object-src 'none', frame-ancestors 'none'.",
    },
    {
      nama: "x-content-type-options",
      nilai: xcto,
      lulus: Boolean(xcto && xcto.trim().toLowerCase() === "nosniff"),
      catatan: "Wajib bernilai 'nosniff'.",
    },
    {
      nama: "referrer-policy",
      nilai: referrer,
      lulus: Boolean(referrer && referrer.trim().length > 0),
      catatan: "Wajib ada dan tidak kosong.",
    },
    {
      nama: "permissions-policy",
      nilai: permissions,
      lulus: Boolean(permissions && permissions.trim().length > 0),
      catatan: "Wajib ada dan tidak kosong.",
    },
    {
      nama: "x-powered-by (tidak boleh bocor)",
      nilai: poweredBy,
      lulus: poweredBy === null,
      catatan: poweredBy === null ? "Header disembunyikan." : "Header membocorkan teknologi server.",
    },
  ];

  console.log(`Target : ${targetUrl}`);
  console.log(`Status : HTTP ${response.status}`);
  console.log("---");

  let semuaLulus = true;
  for (const item of cek) {
    const label = item.lulus ? "[PASS]" : "[FAIL]";
    console.log(`${label} ${item.nama}: ${formatNilai(item.nilai)}`);
    if (item.catatan) {
      console.log(`       ${item.catatan}`);
    }
    if (!item.lulus) {
      semuaLulus = false;
    }
  }

  console.log("---");
  if (semuaLulus) {
    console.log("RINGKASAN: LULUS (semua pemeriksaan header keamanan terpenuhi).");
    process.exitCode = 0;
  } else {
    console.log("RINGKASAN: GAGAL (ada header keamanan yang belum memenuhi syarat).");
    process.exitCode = 1;
  }
}

main();
