import type { Metadata } from "next";
import { haySesion } from "@/lib/adminAuth";
import { AdminClient } from "./AdminClient";

export const metadata: Metadata = {
  title: "Panel privado",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  return <AdminClient dentro={await haySesion()} />;
}
