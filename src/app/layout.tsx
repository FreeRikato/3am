import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "3 AM",
  description: "A voice game about fixing a real outage with your team.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="bg-black text-neutral-300">{children}</body>
    </html>
  );
}
