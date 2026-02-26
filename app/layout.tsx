import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk, VT323 } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";

import "./globals.css";

const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-plex", weight: ["400", "500", "700"] });
const vt323 = VT323({ subsets: ["latin"], variable: "--font-vt323", weight: ["400"] });

export const metadata: Metadata = {
  title: "COBOL Currency Core",
  description: "Interactive mainframe simulator for global banking transaction training"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className={`${space.variable} ${plex.variable} ${vt323.variable} bg-background font-sans text-foreground antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

