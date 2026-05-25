import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SATUSEHAT — Pendaftaran Pasien",
  description: "Simulasi alur pendaftaran pasien ke platform SATUSEHAT Kemenkes RI",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
