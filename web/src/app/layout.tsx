import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/providers";
import "./globals.css";

// Kept in the project so a build never needs the internet. Each file holds English, Yoruba and Igbo letters, and the ₦ sign.
const jakarta = localFont({ src: "./fonts/PlusJakartaSans.woff2", weight: "200 800", variable: "--font-jakarta" });
const geistMono = localFont({ src: "./fonts/GeistMono.woff2", weight: "100 900", variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "haytcharr: No worker pays to get paid",
  description: "Pay all your staff in one click. Workers can collect pay they have already earned before payday, for ₦0.",
};

// "cover" lets the phone's bottom bar sit clear of the home-swipe line (see safe-area in app-shell).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
