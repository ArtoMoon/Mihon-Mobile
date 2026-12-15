import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "./themes";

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
    <html lang="tr" suppressHydrationWarning className={`dark ${inter.variable} ${spaceGrotesk.variable}`}>
      <head>
        {/* Kayıtlı temayı ilk boyamadan önce uygula (renk sıçraması olmasın) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="font-sans bg-th-bg text-th-fg antialiased selection:bg-th-accent/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
