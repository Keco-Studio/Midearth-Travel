import type { Metadata } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { FooterContentProvider } from "@/context/footer-content-context";
import { LangProvider } from "@/context/lang-context";
import { NavbarContentProvider } from "@/context/navbar-content-context";
import { SiteSettingsProvider } from "@/context/site-settings-context";
import { getHomeModule } from "@/lib/home-content";
import { resolveStoredLanguage } from "@/lib/localized-content";
import { loadPublishedHomeModules } from "@/lib/supabase-home-content";
import { loadGlobalSettings } from "@/lib/supabase-global-settings";
import "./globals.css";

const sourceHanSans = localFont({
  src: "./fonts/source-han-sans-sc-regular.woff2",
  display: "swap",
  preload: false,
  weight: "400",
  variable: "--font-source-han-sans",
});

const sourceHanSerif = localFont({
  src: [
    {
      path: "./fonts/source-han-serif-cn-regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/source-han-serif-cn-bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  adjustFontFallback: "Times New Roman",
  preload: false,
  variable: "--font-source-han-serif",
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await loadGlobalSettings().catch(() => null);
  const siteName = settings?.siteName?.trim() || "Midearth Travel";
  const tagline = settings?.tagline?.trim() || "Ottawa Travel Agency | Bus Tours";

  return {
    title: `${siteName} | ${tagline}`,
    description:
      settings?.tagline?.trim() ||
      "Ottawa's premier travel agency specializing in all-inclusive vacation packages, bus tours to Canada and the United States, air tickets, and hotel reservations.",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, modules, cookieStore] = await Promise.all([
    loadGlobalSettings(),
    loadPublishedHomeModules().catch(() => []),
    cookies(),
  ]);
  const initialLang = resolveStoredLanguage(cookieStore.get("midearth-lang")?.value ?? null);
  const navbarContent = getHomeModule(modules, "navbar").data;
  const footerContent = getHomeModule(modules, "footer").data;

  return (
    <html
      lang={initialLang === "zh" ? "zh-Hans" : "en"}
      className={`${sourceHanSans.variable} ${sourceHanSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans antialiased">
        <SiteSettingsProvider settings={settings}>
          <NavbarContentProvider content={navbarContent}>
            <FooterContentProvider content={footerContent}>
              <LangProvider initialLang={initialLang}>{children}</LangProvider>
            </FooterContentProvider>
          </NavbarContentProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
