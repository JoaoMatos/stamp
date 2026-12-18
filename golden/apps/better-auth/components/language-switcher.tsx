"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Locale, locales, switchLocalePath } from "@/lib/i18n/config";
import { rememberLocale } from "@/lib/i18n/remember";

interface LanguageSwitcherProps {
  readonly current: Locale;
  readonly label: string;
  readonly names: Readonly<Record<Locale, string>>;
}

/** Links to the same page in each language, and remembers the choice. */
export function LanguageSwitcher({ current, label, names }: LanguageSwitcherProps) {
  const pathname = usePathname();

  return (
    <nav aria-label={label}>
      <ul className="flex items-center gap-1 text-sm">
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={switchLocalePath(pathname, locale)}
              hrefLang={locale}
              lang={locale}
              aria-current={locale === current ? "true" : undefined}
              onClick={() => rememberLocale(locale)}
              className="rounded-md px-2 py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:font-semibold aria-[current=true]:underline aria-[current=true]:underline-offset-4"
            >
              {names[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
