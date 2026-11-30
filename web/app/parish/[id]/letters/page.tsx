"use client";
import { useParams } from "next/navigation";
import { Redirect } from "@/components/redirect";

// The letter tray lives in Correspondence now
export default function LettersRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Redirect to={`/parish/${id}/correspondence`} />;
}
