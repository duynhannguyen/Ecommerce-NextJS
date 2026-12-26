import type { Metadata } from "next";
import "./globals.css";
import { bodyFont, displayFont } from "./fonts";
import Footer from "@/components/layout/footer";
import Header from "@/components/layout/header";
import SkipLink from "@/components/layout/skip-link";
import { getSiteUrl, SITE } from "@/lib/site";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE.name}: sách, sổ tay và đồ dùng học tập`,
    template: `%s | ${SITE.shortName}`,
  },
  description: SITE.description,
  openGraph: { type: "website", locale: "vi_VN", siteName: SITE.name },
  ...(process.env.GOOGLE_SITE_VERIFICATION && {
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  }),
  // A preview deployment must not be indexed.
  ...(process.env.VERCEL_ENV === "preview" && {
    robots: { index: false, follow: false },
  }),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${bodyFont.variable} ${displayFont.variable}`}
      suppressHydrationWarning
    >
      <body className="flex min-h-dvh flex-col font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SkipLink />
          <Header />
          <main
            id="main-content"
            className="mx-auto w-full max-w-8xl grow px-4 md:px-12"
          >
            {children}
          </main>
          <Footer />
          {/* Last: Sonner sends the focus back when Tab leaves a toast, which
              before the page is a keyboard trap while the toast shows. */}
          <Toaster richColors containerAriaLabel="Thông báo" />
        </ThemeProvider>
      </body>
    </html>
  );
}
