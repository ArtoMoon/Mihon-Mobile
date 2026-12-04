import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

// Telefonda çentik/alt çubuk alanlarını kullanabilmek için (env(safe-area-inset-*))
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#09070f",
};

export const metadata = {
  title: "Mihon",
  description: "Mihon • Müzik Oynatici",
};

export default function RootLayout({ children }) {
  return (
    <html lang="tr" className={`dark ${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="font-sans bg-[#09070f] text-[#f6f4fb] antialiased selection:bg-[#a78bfa]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
