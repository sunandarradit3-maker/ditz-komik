import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DiTz Komik — Reader API Gratis",
  description:
    "Comic reader modern dengan katalog public domain dan provider MangaDex opsional.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
