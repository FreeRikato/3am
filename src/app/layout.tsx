import type { Metadata } from "next";
import { Anek_Devanagari, Anek_Latin, Anek_Tamil, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const anek = Anek_Latin({ subsets: ["latin"], variable: "--font-anek" });
const anekTamil = Anek_Tamil({ subsets: ["tamil"], variable: "--font-anek-tamil" });
const anekDevanagari = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-anek-devanagari" });
const plexMono = IBM_Plex_Mono({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "3 AM",
  description: "A voice game about fixing a real outage with your team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anek.variable} ${anekTamil.variable} ${anekDevanagari.variable} ${plexMono.variable}`}>
      <body className="bg-sleep font-sans text-cream">{children}</body>
    </html>
  );
}
