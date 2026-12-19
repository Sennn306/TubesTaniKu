import "server-only";
import { z } from "zod";

const skemaResponsOpenMeteo = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    weather_code: z.number(),
  }),
});

export interface InfoCuacaMicroHub {
  sumber: "open-meteo" | "fallback";
  lokasi: string;
  suhuCelsius: number | null;
  kelembapanPersen: number | null;
  kondisiCuaca: string;
  rekomendasiPenyimpanan: string;
  waktuPengamatan: string | null;
  catatanFallback?: string;
}

const KOORDINAT_MICROHUB = {
  lokasi: "Micro-Hub Sentra Lembang, Jawa Barat",
  latitude: -6.8123,
  longitude: 107.6177,
};

function deskripsiKodeCuacaWmo(kode: number): string {
  if (kode === 0) return "Cerah";
  if (kode >= 1 && kode <= 3) return "Berawan Sebagian";
  if (kode === 45 || kode === 48) return "Berkabut";
  if (kode >= 51 && kode <= 67) return "Hujan Ringan - Sedang";
  if (kode >= 80 && kode <= 82) return "Hujan Lokal";
  if (kode >= 95) return "Hujan Disertai Petir";
  return "Kondisi Atmosfer Normal";
}

export function susunRekomendasiPascapanen(
  komoditas: string,
  suhuCelsius: number | null,
  kelembapanPersen: number | null
): string {
  const nama = komoditas.replace(/_/g, " ");

  if (suhuCelsius === null || kelembapanPersen === null) {
    if (nama === "Beras Organik") {
      return "Simpan karung beras organik di palet kering bersuhu ruang sejuk (< 25°C) dengan kelembapan relatif di bawah 70%.";
    }
    if (nama === "Cabai Merah") {
      return "Simpan cabai merah pada keranjang berventilasi di ruang sejuk (8–10°C, kelembapan 85–90%) dan hindari penumpukan lembap.";
    }
    return "Simpan tomat pada rak berventilasi teduh (12–15°C, kelembapan 85–90%) dan pisahkan buah matang penuh.";
  }

  if (nama === "Beras Organik") {
    if (kelembapanPersen > 75) {
      return `Kelembapan udara saat ini cukup tinggi (${kelembapanPersen}%). Gunakan palet kedap lembap dan aktifkan dehumidifier gudang agar kadar air beras organik tetap <= 14%.`;
    }
    return `Kondisi udara (${suhuCelsius}°C, RH ${kelembapanPersen}%) aman untuk penyimpanan beras organik di ruang kering berventilasi.`;
  }

  if (nama === "Cabai Merah") {
    if (suhuCelsius > 26 || kelembapanPersen > 88) {
      return `Suhu/kelembapan sekitar (${suhuCelsius}°C, RH ${kelembapanPersen}%) berisiko mempercepat pembusukan tangkai cabai. Segera pindahkan ke ruang pra-pendinginan (8–10°C) dengan sirkulasi udara aktif.`;
    }
    return `Suhu micro-hub (${suhuCelsius}°C, RH ${kelembapanPersen}%) kondusif untuk sortasi cabai merah sebelum pengiriman ke pasar.`;
  }

  if (suhuCelsius > 25) {
    return `Suhu micro-hub (${suhuCelsius}°C) mempercepat pelunakan tomat. Simpan di ruang teduh berventilasi (12–15°C) dan hindari paparan sinar matahari langsung.`;
  }
  return `Suhu micro-hub (${suhuCelsius}°C, RH ${kelembapanPersen}%) optimal untuk menjaga kesegaran tomat selama distribusi harian.`;
}

export async function ambilInfoCuacaPascapanen(
  komoditas: string,
  fetchImpl: typeof fetch = fetch
): Promise<InfoCuacaMicroHub> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(KOORDINAT_MICROHUB.latitude));
  url.searchParams.set("longitude", String(KOORDINAT_MICROHUB.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,weather_code"
  );
  url.searchParams.set("timezone", "Asia/Jakarta");

  try {
    const response = await fetchImpl(url.toString(), {
      signal: AbortSignal.timeout(4000),
      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const rawJson: unknown = await response.json();
    const parsed = skemaResponsOpenMeteo.safeParse(rawJson);
    if (!parsed.success) {
      throw new Error("Skema respons Open-Meteo tidak sesuai.");
    }

    const { temperature_2m, relative_humidity_2m, weather_code, time } =
      parsed.data.current;

    return {
      sumber: "open-meteo",
      lokasi: KOORDINAT_MICROHUB.lokasi,
      suhuCelsius: temperature_2m,
      kelembapanPersen: relative_humidity_2m,
      kondisiCuaca: deskripsiKodeCuacaWmo(weather_code),
      rekomendasiPenyimpanan: susunRekomendasiPascapanen(
        komoditas,
        temperature_2m,
        relative_humidity_2m
      ),
      waktuPengamatan: time,
    };
  } catch {
    return {
      sumber: "fallback",
      lokasi: KOORDINAT_MICROHUB.lokasi,
      suhuCelsius: null,
      kelembapanPersen: null,
      kondisiCuaca: "Data Telemetri Cuaca Tidak Tersedia",
      rekomendasiPenyimpanan: susunRekomendasiPascapanen(
        komoditas,
        null,
        null
      ),
      waktuPengamatan: null,
      catatanFallback:
        "Layanan cuaca eksternal (Open-Meteo) sedang tidak terjangkau. Menampilkan panduan penyimpanan pascapanen standar micro-hub.",
    };
  }
}
