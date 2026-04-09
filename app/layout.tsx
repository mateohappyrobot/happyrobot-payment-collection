import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const tobias = localFont({
  src: '../public/fonts/Tobias-Regular.otf',
  variable: '--font-tobias',
  display: 'swap',
});

const suisse = localFont({
  src: '../public/fonts/SuisseIntl-Regular.ttf',
  variable: '--font-suisse',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "HappyRobot - Cobro de Deuda",
  description: "Demo de cobro de deuda automatizado con IA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`h-full antialiased ${tobias.variable} ${suisse.variable}`}>
      <body className="min-h-full flex flex-col font-suisse">{children}</body>
    </html>
  );
}
