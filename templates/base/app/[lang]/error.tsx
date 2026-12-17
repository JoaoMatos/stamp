"use client";

import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";
import { getCommonMessages } from "@/lib/i18n/messages";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const { lang } = useParams<{ lang?: string }>();
  const messages = getCommonMessages(hasLocale(lang) ? lang : defaultLocale).error;

  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">{messages.title}</h1>
      <p className="text-muted-foreground">{messages.description}</p>
      <Button onClick={reset}>{messages.retry}</Button>
    </div>
  );
}
