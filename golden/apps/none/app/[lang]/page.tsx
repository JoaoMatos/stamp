import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCatalogMessages } from "@/lib/catalog/messages";
import { listEntries } from "@/lib/catalog/repository";
import { hasLocale, type Locale } from "@/lib/i18n/config";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const messages = getCatalogMessages(lang);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{messages.title}</h1>
        <p className="text-muted-foreground">{messages.description}</p>
      </div>
      {/* The heading above is static. The entries come from the database, so they stream in. */}
      <Suspense fallback={<p role="status">{messages.loading}</p>}>
        <Entries locale={lang} empty={messages.empty} />
      </Suspense>
    </div>
  );
}

async function Entries({ locale, empty }: { locale: Locale; empty: string }) {
  // Read the database on each request, not while building: a build has no database.
  await connection();
  const entries = await listEntries(locale);
  if (entries.length === 0) return <p className="text-muted-foreground">{empty}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {entries.map((entry) => (
        <li key={entry.slug} className="flex flex-col gap-1 rounded-lg border p-4">
          <h2 className="font-medium">{entry.name}</h2>
          <p className="text-muted-foreground">{entry.summary}</p>
        </li>
      ))}
    </ul>
  );
}
