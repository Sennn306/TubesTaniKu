"use client";

import { useActionState } from "react";
import { daftar } from "../actions";

export function FormDaftar() {
  const [status, aksi, pending] = useActionState(daftar, {});
  return (
    <form action={aksi} className="mx-auto max-w-sm space-y-3">
      <label htmlFor="name" className="block font-medium">
        Nama
      </label>
      <input
        id="name"
        name="name"
        type="text"
        autoComplete="name"
        required
        className="w-full rounded border px-3 py-2"
      />
      <label htmlFor="email" className="block font-medium">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        className="w-full rounded border px-3 py-2"
      />
      <label htmlFor="password" className="block font-medium">
        Kata sandi
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        className="w-full rounded border px-3 py-2"
      />
      <button
        disabled={pending}
        className="rounded bg-blue-700 px-4 py-2 text-white"
      >
        {pending ? "Memproses..." : "Daftar"}
      </button>
      <p aria-live="polite" className="text-sm text-red-700">
        {status.pesan}
      </p>
    </form>
  );
}
