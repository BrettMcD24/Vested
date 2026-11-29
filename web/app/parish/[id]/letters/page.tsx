"use client";

// The letter tray moved into Donor care; keep old links working.
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function LettersRedirect() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => router.replace(`/parish/${id}/donor-care`), [id, router]);
  return <main className="mx-auto max-w-6xl px-4 py-8">Opening donor care...</main>;
}
