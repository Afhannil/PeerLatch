import type { Metadata } from "next";
import { Space_Grotesk, DM_Sans, Fira_Code } from "next/font/google";
import "./globals.css";
import { DeskSessionProvider } from "@/components/DeskSessionProvider";
import { ElasticBackdrop } from "@/components/ElasticBackdrop";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fira-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PeerLatch | Trustless P2P Crypto Escrow and Settlement Desk",
  description:
    "Settle peer to peer USDC, USDT, and ETH trades over Wise, Revolut, PayPal, and Binance Pay using Primus zkTLS payment receipt proofs with zero middlemen.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${dmSans.variable} ${firaCode.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#FFFAF7] text-[#17110D] antialiased selection:bg-[#FF4D00]/18 selection:text-[#16100C]">
        <DeskSessionProvider>
          <ElasticBackdrop />
          <Navbar />
          <main className="flex-1 relative z-10">{children}</main>
          <Footer />
        </DeskSessionProvider>
      </body>
    </html>
  );
}
