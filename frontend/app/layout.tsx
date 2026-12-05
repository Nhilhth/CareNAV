import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareNAV",
  description: "Navigate with Precision, Care with Confidence",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body 
        className="antialiased min-h-screen bg-[#F3FAF0] text-slate-800" 
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}