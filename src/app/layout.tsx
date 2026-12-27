import type { Metadata } from "next";
import { IBM_Plex_Mono, Mukta, Mukta_Malar } from "next/font/google";
import "./globals.css";

const mukta = Mukta({ weight: ["400", "600", "700"], subsets: ["latin", "devanagari"], variable: "--font-mukta" });
const muktaMalar = Mukta_Malar({ weight: ["400", "600", "700"], subsets: ["tamil"], variable: "--font-mukta-malar" });
const plexMono = IBM_Plex_Mono({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "3 AM",
  description: "A voice game about fixing a real outage with your team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mukta.variable} ${muktaMalar.variable} ${plexMono.variable}`}>
      <body className="bg-sleep font-sans text-cream">{children}</body>
    </html>
  );
}
