import type { Metadata } from "next";
import "./globals.css";
import { bodyFont, displayFont } from "./fonts";
import Nav from "@/components/navigation/nav";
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
      <body className="font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <div className="px-6 md:px-12 max-w-8xl mx-auto ">
            <Nav />
            <Toaster richColors containerAriaLabel="Thông báo" />
            {children}
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
