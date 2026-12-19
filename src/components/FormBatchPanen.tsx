"use client";

import { useActionState } from "react";
import { simpanBatchPanen } from "@/app/batch/actions";
import type { StatusForm } from "@/lib/status-form";

const awal: StatusForm = {};
const kelasKolom =
  "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function FormBatchPanen() {
  const [status, aksi, pending] = useActionState(simpanBatchPanen, awal);
  const g = status.galat;
  const n = status.nilai;

  const farmerNameError = g?.farmerName?.[0];
  const commodityNameError = g?.commodityName?.[0];
  const weightKgError = g?.weightKg?.[0];
  const gradeError = g?.grade?.[0];
  const farmerPayoutError = g?.farmerPayout?.[0];

  const payoutDescribedBy = farmerPayoutError
    ? "petunjuk-farmerPayout galat-farmerPayout"
    : "petunjuk-farmerPayout";

  return (
    <form action={aksi} className="mt-6 space-y-4" noValidate>
      {status.pesan && status.sukses && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800"
        >
          {status.pesan}
        </div>
      )}

      {status.pesan && !status.sukses && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800"
        >
          {status.pesan}
        </div>
      )}

      <div>
        <label
          htmlFor="farmerName"
          className="block text-sm font-medium text-slate-800"
        >
          Nama Petani
        </label>
        <input
          id="farmerName"
          name="farmerName"
          type="text"
          required
          minLength={3}
          maxLength={80}
          defaultValue={n?.farmerName ?? ""}
          className={kelasKolom}
          aria-invalid={farmerNameError ? true : undefined}
          aria-describedby={farmerNameError ? "galat-farmerName" : undefined}
        />
        {farmerNameError && (
          <p id="galat-farmerName" className="mt-1 text-xs font-medium text-red-700">
            {farmerNameError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="commodityName"
          className="block text-sm font-medium text-slate-800"
        >
          Komoditas
        </label>
        <select
          id="commodityName"
          name="commodityName"
          required
          key={`komoditas-${n?.commodityName ?? "awal"}`}
          defaultValue={n?.commodityName ?? ""}
          className={kelasKolom}
          aria-invalid={commodityNameError ? true : undefined}
          aria-describedby={
            commodityNameError ? "galat-commodityName" : undefined
          }
        >
          <option value="" disabled>
            Pilih jenis komoditas
          </option>
          <option value="Cabai Merah">Cabai Merah</option>
          <option value="Beras Organik">Beras Organik</option>
          <option value="Tomat">Tomat</option>
        </select>
        {commodityNameError && (
          <p
            id="galat-commodityName"
            className="mt-1 text-xs font-medium text-red-700"
          >
            {commodityNameError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="weightKg"
          className="block text-sm font-medium text-slate-800"
        >
          Berat Panen (kg)
        </label>
        <input
          id="weightKg"
          name="weightKg"
          type="number"
          step="0.1"
          required
          min={0.1}
          max={10000}
          defaultValue={n?.weightKg ?? ""}
          className={kelasKolom}
          aria-invalid={weightKgError ? true : undefined}
          aria-describedby={weightKgError ? "galat-weightKg" : undefined}
        />
        {weightKgError && (
          <p id="galat-weightKg" className="mt-1 text-xs font-medium text-red-700">
            {weightKgError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="grade"
          className="block text-sm font-medium text-slate-800"
        >
          Grade Mutu
        </label>
        <select
          id="grade"
          name="grade"
          required
          key={`grade-${n?.grade ?? "awal"}`}
          defaultValue={n?.grade ?? ""}
          className={kelasKolom}
          aria-invalid={gradeError ? true : undefined}
          aria-describedby={gradeError ? "galat-grade" : undefined}
        >
          <option value="" disabled>
            Pilih grade
          </option>
          <option value="GRADE_A">Grade A</option>
          <option value="GRADE_B">Grade B</option>
        </select>
        {gradeError && (
          <p id="galat-grade" className="mt-1 text-xs font-medium text-red-700">
            {gradeError}
          </p>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
        <input
          type="checkbox"
          name="isOrganic"
          key={`organik-${n?.isOrganic ?? "true"}`}
          defaultChecked={n ? n.isOrganic === "true" : true}
        />
        Produk Organik
      </label>

      <div>
        <label
          htmlFor="farmerPayout"
          className="block text-sm font-medium text-slate-800"
        >
          Kontak &amp; Rekening Payout Petani (Opsional — Dienkripsi AES-256-GCM)
        </label>
        <input
          id="farmerPayout"
          name="farmerPayout"
          type="text"
          maxLength={200}
          defaultValue={n?.farmerPayout ?? ""}
          placeholder="Contoh: BRI-SIMULASI 0001-01-000123-50-1 a.n. Budi / 0800-0000-0101"
          className={kelasKolom}
          aria-invalid={farmerPayoutError ? true : undefined}
          aria-describedby={payoutDescribedBy}
        />
        <p id="petunjuk-farmerPayout" className="mt-1 text-xs text-slate-500">
          Data ini dienkripsi di server dengan AAD terikat batch dan hanya dapat
          dilihat oleh petani pemilik, petugas QC, atau Admin.
        </p>
        {farmerPayoutError && (
          <p
            id="galat-farmerPayout"
            className="mt-1 text-xs font-medium text-red-700"
          >
            {farmerPayoutError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
      >
        {pending ? "Menyimpan..." : "Simpan Batch Panen"}
      </button>
    </form>
  );
}
