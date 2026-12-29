import type { Metadata } from "next";
import { Anek_Bangla, Anek_Devanagari, Anek_Gujarati, Anek_Gurmukhi, Anek_Kannada, Anek_Latin, Anek_Malayalam, Anek_Odia, Anek_Tamil, Anek_Telugu, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const anek = Anek_Latin({ subsets: ["latin"], variable: "--font-anek" });
const anekTamil = Anek_Tamil({ subsets: ["tamil"], variable: "--font-anek-tamil" });
const anekDevanagari = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-anek-devanagari" });
const anekTelugu = Anek_Telugu({ subsets: ["telugu"], variable: "--font-anek-telugu", preload: false });
const anekKannada = Anek_Kannada({ subsets: ["kannada"], variable: "--font-anek-kannada", preload: false });
const anekMalayalam = Anek_Malayalam({ subsets: ["malayalam"], variable: "--font-anek-malayalam", preload: false });
const anekBangla = Anek_Bangla({ subsets: ["bengali"], variable: "--font-anek-bengali", preload: false });
const anekGujarati = Anek_Gujarati({ subsets: ["gujarati"], variable: "--font-anek-gujarati", preload: false });
const anekGurmukhi = Anek_Gurmukhi({ subsets: ["gurmukhi"], variable: "--font-anek-gurmukhi", preload: false });
const anekOdia = Anek_Odia({ subsets: ["oriya"], variable: "--font-anek-oriya", preload: false });
const plexMono = IBM_Plex_Mono({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "3 AM",
  description: "A voice game about fixing a real outage with your team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anek.variable} ${anekTamil.variable} ${anekDevanagari.variable} ${plexMono.variable} ${anekTelugu.variable} ${anekKannada.variable} ${anekMalayalam.variable} ${anekBangla.variable} ${anekGujarati.variable} ${anekGurmukhi.variable} ${anekOdia.variable}`}>
      <body className="bg-sleep font-sans text-cream">{children}</body>
    </html>
  );
}
