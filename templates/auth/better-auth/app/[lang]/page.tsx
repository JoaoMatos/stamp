import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ItemList } from "@/components/item-list";
import { SignOutButton } from "@/components/sign-out-button";
import { getAuthMessages } from "@/lib/auth/messages";
import { hasLocale, type Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/messages";
import { getAccount } from "@/lib/identity";
import { getItemsMessages } from "@/lib/items/messages";
import { listItems } from "@/lib/items/repository";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  // Everything on this page depends on who is signed in, so all of it streams in.
  return (
    <Suspense fallback={<p role="status">{getItemsMessages(lang).loading}</p>}>
      <List locale={lang} />
    </Suspense>
  );
}

async function List({ locale }: { locale: Locale }) {
  const account = await getAccount();
  if (account === null) redirect(`/${locale}/sign-in`);

  const messages = getItemsMessages(locale);
  const authMessages = getAuthMessages(locale);
  const items = await listItems(account.ownerId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 truncate text-sm text-muted-foreground">
          {formatMessage(authMessages.signedInAs, { email: account.email })}
        </p>
        <SignOutButton locale={locale} label={authMessages.signOut} />
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{messages.title}</h1>
        <p className="text-muted-foreground">{messages.description}</p>
      </div>
      <ItemList initialItems={items} locale={locale} messages={messages} />
    </div>
  );
}
