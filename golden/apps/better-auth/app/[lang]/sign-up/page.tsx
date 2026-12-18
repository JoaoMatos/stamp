import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { SignedInRedirect } from "@/components/signed-in-redirect";
import { getAuthMessages } from "@/lib/auth/messages";
import { hasLocale } from "@/lib/i18n/config";

export default async function SignUpPage({ params }: PageProps<"/[lang]/sign-up">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const messages = getAuthMessages(lang);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <Suspense fallback={null}>
        <SignedInRedirect locale={lang} />
      </Suspense>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{messages.signUp.title}</h1>
        <p className="text-muted-foreground">{messages.signUp.description}</p>
      </div>
      <AuthForm mode="sign-up" locale={lang} messages={messages} />
      <p className="text-sm text-muted-foreground">
        {messages.signUp.switchPrompt}{" "}
        <Link href={`/${lang}/sign-in`} className="font-medium text-foreground underline underline-offset-4">
          {messages.signUp.switchLink}
        </Link>
      </p>
    </div>
  );
}
