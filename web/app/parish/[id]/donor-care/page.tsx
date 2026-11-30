"use client";
import { useParams } from "next/navigation";
import { Redirect } from "@/components/redirect";

// Renamed: Donor care → Correspondence
export default function DonorCareRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Redirect to={`/parish/${id}/correspondence`} />;
}
