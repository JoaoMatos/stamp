import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemList } from "@/components/item-list";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { getOwner } from "@/lib/identity";
import { getItemsMessages, type ItemsMessages } from "@/lib/items/messages";
import { listItems } from "@/lib/items/repository";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const messages = getItemsMessages(lang);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{messages.title}</h1>
        <p className="text-muted-foreground">{messages.description}</p>
      </div>
      {/* The heading above is static. The list depends on who is asking, so it streams in. */}
      <Suspense fallback={<p role="status">{messages.loading}</p>}>
        <Items locale={lang} messages={messages} />
      </Suspense>
    </div>
  );
}

async function Items({ locale, messages }: { locale: Locale; messages: ItemsMessages }) {
  const owner = await getOwner();
  const items = owner === null ? [] : await listItems(owner);
  return <ItemList initialItems={items} locale={locale} messages={messages} />;
}
