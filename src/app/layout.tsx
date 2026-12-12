import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Arabic,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { AppProvider } from "@/components/ToastProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

const notoArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-urdu",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CivitasRoll Pakistan — Electoral Constituency, CNIC & NADRA Voter Registry",
  description:
    "Enterprise electoral roll platform with Pakistan CNIC & NADRA Verisys verification, Face & Thumb biometrics, FRC family trees, overseas tracking, معذوری accessibility, and SHA-256 audit compliance.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable} ${notoArabic.variable}`}
    >
      <body className="font-sans bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-blue-100 selection:text-blue-900">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
