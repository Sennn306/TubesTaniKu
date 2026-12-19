"use client";

import { useActionState, useState } from "react";
import { tambahQualityCheck } from "@/app/katalog/ulasan-actions";
import type { StatusForm } from "@/lib/status-form";

const statusAwal: StatusForm = {};

export default function FormQualityCheck({
  batchId,
  defaultInspectorName = "",
}: {
  batchId: number;
  defaultInspectorName?: string;
}) {
  const aksiServer = tambahQualityCheck.bind(null, batchId);
  const [notes, setNotes] = useState("");

  const [state, formAction, isPending] = useActionState(
    async (prev: StatusForm, formData: FormData) => {
      const hasil = await aksiServer(prev, formData);
      if (hasil.sukses) {
        setNotes("");
      } else if (hasil.nilai?.notes !== undefined) {
        setNotes(hasil.nilai.notes);
      }
      return hasil;
    },
    statusAwal
  );

  // Nilai turunan (derived state): dihitung langsung pada saat render tanpa useState terpisah dan tanpa useEffect
  const sisa = 500 - notes.length;

  const idInspector = `inspectorName-${batchId}`;
  const idScore = `score-${batchId}`;
  const idNotes = `notes-${batchId}`;
  const idHintNotes = `petunjuk-notes-${batchId}`;

  const errInspector = state.galat?.inspectorName?.[0];
  const errScore = state.galat?.score?.[0];
  const errNotes = state.galat?.notes?.[0];

  const idErrInspector = `galat-inspectorName-${batchId}`;
  const idErrScore = `galat-score-${batchId}`;
  const idErrNotes = `galat-notes-${batchId}`;

  return (
    <form
      action={formAction}
      className="mt-6 rounded-lg border border-slate-200 p-4 shadow-sm bg-white"
      noValidate
    >
      <h3 className="text-lg font-semibold text-slate-900">
        Tambah Catatan Inspeksi Mutu
      </h3>

      {state.pesan && state.sukses && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {state.pesan}
        </div>
      )}

      {state.pesan && !state.sukses && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {state.pesan}
        </div>
      )}

      {/* Input Nama Pemeriksa */}
      <div className="mt-4">
        <label
          htmlFor={idInspector}
          className="block text-sm font-medium text-slate-700"
        >
          Nama Pemeriksa
        </label>
        <input
          type="text"
          id={idInspector}
          name="inspectorName"
          required
          minLength={2}
          maxLength={60}
          key={`insp-${state.nilai?.inspectorName ?? defaultInspectorName}`}
          defaultValue={state.nilai?.inspectorName ?? defaultInspectorName}
          aria-invalid={errInspector ? true : undefined}
          aria-describedby={errInspector ? idErrInspector : undefined}
          className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        {errInspector && (
          <p id={idErrInspector} className="mt-1 text-xs font-medium text-red-700">
            {errInspector}
          </p>
        )}
      </div>

      {/* Input Skor Mutu */}
      <div className="mt-4">
        <label
          htmlFor={idScore}
          className="block text-sm font-medium text-slate-700"
        >
          Skor Mutu (1 - 5)
        </label>
        <input
          type="number"
          id={idScore}
          name="score"
          min="1"
          max="5"
          key={`skor-${state.nilai?.score ?? "5"}`}
          defaultValue={state.nilai?.score ?? "5"}
          required
          aria-invalid={errScore ? true : undefined}
          aria-describedby={errScore ? idErrScore : undefined}
          className="mt-1 block w-28 rounded-lg border border-slate-300 p-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        {errScore && (
          <p id={idErrScore} className="mt-1 text-xs font-medium text-red-700">
            {errScore}
          </p>
        )}
      </div>

      {/* Input Catatan Inspeksi dengan Penghitung Sisa Karakter */}
      <div className="mt-4">
        <label
          htmlFor={idNotes}
          className="block text-sm font-medium text-slate-700"
        >
          Catatan Inspeksi
        </label>
        <textarea
          id={idNotes}
          name="notes"
          rows={3}
          required
          minLength={5}
          maxLength={500}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-invalid={errNotes ? true : undefined}
          aria-describedby={
            errNotes ? `${idHintNotes} ${idErrNotes}` : idHintNotes
          }
          className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        <div
          id={idHintNotes}
          className="mt-1 flex justify-between items-center text-xs text-slate-500"
        >
          <span>Minimal 5, maksimal 500 karakter</span>
          <span className={sisa < 50 ? "text-amber-600 font-medium" : ""}>
            {sisa} karakter tersisa
          </span>
        </div>
        {errNotes && (
          <p id={idErrNotes} className="mt-1 text-xs font-medium text-red-700">
            {errNotes}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 transition"
      >
        {isPending ? "Menyimpan..." : "Kirim Hasil Inspeksi"}
      </button>
    </form>
  );
}
