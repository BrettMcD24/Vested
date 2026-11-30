"use client";
import { useParams } from "next/navigation";
import { Redirect } from "@/components/redirect";

// Renamed: Donors → Households
export default function DonorsRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Redirect to={`/parish/${id}/households`} />;
}
