import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LanguageSwitcher } from "@/components/language-switcher";
import { hasLocale, locales } from "@/lib/i18n/config";
import { getCommonMessages } from "@/lib/i18n/messages";
import "../globals.css";

export const metadata: Metadata = {
  title: "__STAMP_APP_NAME__",
};

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const messages = getCommonMessages(lang);

  return (
    <html lang={lang} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b">
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-4 py-3">
            <span className="font-semibold">__STAMP_APP_NAME__</span>
            <LanguageSwitcher current={lang} label={messages.language.label} names={messages.language.names} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
