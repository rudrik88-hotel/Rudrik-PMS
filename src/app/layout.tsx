import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/lib/auth/context";
import { ThemeProvider } from "@/components/theme/theme-provider";

// ============================================================
// FONTS — next/font/local (self-hosted variable .woff2)
// Self-hosted locally so Vercel Turbopack builds never depend on
// remote Google Fonts network resolution at build time.
// ============================================================
const manrope = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "400 800",
  variable: "--font-manrope",
  display: "swap",
});

const dmSans = localFont({
  src: "./fonts/dm-sans-latin.woff2",
  weight: "400 700",
  variable: "--font-dmsans",
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/fraunces-latin.woff2",
  weight: "600 700",
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Rudrik Hotel PMS — Hospitality Management System",
    template: "%s | Rudrik Hotel PMS",
  },
  description:
    "Rudrik Hotel PMS is a complete multi-property Hotel Management, Operations, Guest Experience, QR Ordering, and Business Intelligence platform.",
  keywords: ["hotel management", "property management system", "PMS", "Rudrik Hotel PMS"],
  robots: { index: false, follow: false },
};

const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('rudrik_theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${manrope.variable} ${dmSans.variable} ${fraunces.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
