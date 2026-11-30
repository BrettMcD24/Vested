"use client";
import { useParams } from "next/navigation";
import { Redirect } from "@/components/redirect";

// Renamed: Donors → Households
export default function DonorRedirect() {
  const { id, donorId } = useParams<{ id: string; donorId: string }>();
  return <Redirect to={`/parish/${id}/households/${donorId}`} />;
}
