"use client";

import { useActionState } from "react";
import { masuk } from "@/app/masuk/actions";
import type { StatusForm } from "@/lib/status-form";

const awal: StatusForm = {};
const kelasKolom =
  "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600";

export default function FormMasuk() {
  const [status, aksi, pending] = useActionState(masuk, awal);
  const g = status.galat;

  const emailError = g?.email?.[0];
  const sandiError = g?.kataSandi?.[0];

  return (
    <form action={aksi} className="mt-6 space-y-4" noValidate>
      {status.pesan && status.sukses && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {status.pesan}
        </div>
      )}

      {status.pesan && !status.sukses && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {status.pesan}
        </div>
      )}

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-slate-800"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="username"
          defaultValue={status.nilai?.email ?? ""}
          className={kelasKolom}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "galat-email" : undefined}
        />
        {emailError && (
          <p id="galat-email" className="mt-1 text-xs font-medium text-red-700">
            {emailError}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="kataSandi"
          className="block text-sm font-medium text-slate-800"
        >
          Kata Sandi
        </label>
        <input
          id="kataSandi"
          name="kataSandi"
          type="password"
          required
          minLength={8}
          autoComplete="current-password"
          className={kelasKolom}
          aria-invalid={sandiError ? true : undefined}
          aria-describedby={sandiError ? "galat-sandi" : undefined}
        />
        {sandiError && (
          <p id="galat-sandi" className="mt-1 text-xs font-medium text-red-700">
            {sandiError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
      >
        {pending ? "Memproses..." : "Masuk"}
      </button>
    </form>
  );
}
