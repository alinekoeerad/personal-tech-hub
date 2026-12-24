import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Vazirmatn } from "next/font/google";
import { Providers } from "@/components/Providers";
import { buildSsrThemeCss, fetchServerPortfolio } from "@/lib/server-api";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Personal Tech Hub",
  description: "Modular self-hosted engineering hub and portfolio.",
};

const colorModeInitScript = `
(function(){
  try {
    var m = localStorage.getItem('pth_color_mode');
    var root = document.documentElement;
    if (m === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.colorScheme = 'light';
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    }
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const portfolio = await fetchServerPortfolio();
  const ssrThemeCss = buildSsrThemeCss(portfolio?.profile?.theme_colors);
  const initialHasLogo = Boolean(portfolio?.profile?.has_logo);

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${inter.variable} ${jetbrainsMono.variable} ${vazirmatn.variable}`}
    >
      <head>
        <link
          id="pth-favicon"
          rel="icon"
          href={initialHasLogo ? "/api/v1/public/logo" : "/logo.png"}
        />
        <link
          id="pth-apple-icon"
          rel="apple-touch-icon"
          href={initialHasLogo ? "/api/v1/public/logo" : "/logo.png"}
        />
        {ssrThemeCss && (
          <style id="pth-ssr-theme" dangerouslySetInnerHTML={{ __html: ssrThemeCss }} />
        )}
        <script dangerouslySetInnerHTML={{ __html: colorModeInitScript }} />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-primary">
        <Providers
          initialThemeColors={portfolio?.profile?.theme_colors}
          initialHasLogo={initialHasLogo}
        >
          {children}
        </Providers>
      </body>
    </html>
  );
}
