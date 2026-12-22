import type { Metadata } from "next";
import { Grenze_Gotisch, Montserrat } from "next/font/google";
import { MARCA } from "@/app/lib/marca";
import "./globals.css";

const display = Grenze_Gotisch({ variable: "--font-display", subsets: ["latin"] });
const corpo = Montserrat({ variable: "--font-corpo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: `${MARCA}: agenda online para quem atende com hora marcada`, template: `%s | ${MARCA}` },
  description: "Agenda online, clientes, equipe e financeiro para quem atende com hora marcada.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
