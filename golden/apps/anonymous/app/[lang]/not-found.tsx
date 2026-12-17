import Link from "next/link";
import { lang } from "next/root-params";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";
import { getCommonMessages } from "@/lib/i18n/messages";

export default async function NotFound() {
  const requested = await lang();
  const locale = hasLocale(requested) ? requested : defaultLocale;
  const messages = getCommonMessages(locale).notFound;

  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">{messages.title}</h1>
      <p className="text-muted-foreground">{messages.description}</p>
      <Link href={`/${locale}`} className="underline underline-offset-4">
        {messages.home}
      </Link>
    </div>
  );
}
