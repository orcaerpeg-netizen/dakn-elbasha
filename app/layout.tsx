import type { Metadata, Viewport } from "next";
import "./globals.css";
import MobilePwaPrompt from "@/components/MobilePwaPrompt";
import WaterDropletSplash from "@/components/WaterDropletSplash";

export const metadata: Metadata = {
  title: "مجموعة صالونات وسبا ومراكز الباشا VIP | دقن الباشا • حمام الباشا • Care in Cave",
  description:
    "مجموعة الباشا VIP: صالون دقن الباشا للحلاقة الرجالية • حمام الباشا للحمام المغربي والسبا • مركز كير إن كيف Care in Cave للعناية بالبشرة والليزر",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "الباشا VIP",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0e",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#0a0a0e" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="الباشا VIP" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Cairo:wght@300;400;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#0a0a0e] text-slate-100 antialiased selection:bg-amber-500 selection:text-black font-sans"
      >
        <WaterDropletSplash />
        {children}
        <MobilePwaPrompt />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(function(r){ try { r.update(); } catch(e){} }).catch(function() {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
