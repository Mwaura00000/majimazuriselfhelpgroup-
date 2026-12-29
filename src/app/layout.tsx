import type { Metadata } from "next";
import "./globals.css";
import { ChamaProvider } from "@/components/ChamaProvider";

export const metadata: Metadata = {
  title: "Majimazuri Chama — Treasury & Member Portal",
  description:
    "Institutional Chama Management System for Majimazuri Chama. Append-only double-entry ledger, KES integer-cent accounting, simulated M-Pesa collections, loan schedules, and PDF statements.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans">
        <ChamaProvider>{children}</ChamaProvider>
      </body>
    </html>
  );
}
