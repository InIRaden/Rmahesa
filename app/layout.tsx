import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getPublishedContent } from "@/lib/content-store";
import "./globals.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPublishedContent();
  return {
    title: content.site.metaTitle,
    description: content.site.metaDescription,
    keywords: ["Raden Mahesa", "Software Engineer", "Entrepreneur", "Product Builder", "Portfolio"],
    icons: {
      icon: "/images/logo-rm.jpg",
      apple: "/images/logo-rm.jpg",
    },
    openGraph: {
      title: content.site.metaTitle,
      description: content.site.metaDescription,
      type: "website",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
