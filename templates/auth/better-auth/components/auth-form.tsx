"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type AuthError, type AuthResult, signIn, signUp } from "@/lib/auth/client";
import type { AuthMessages } from "@/lib/auth/messages";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, signInSchema, signUpSchema } from "@/lib/auth/rules";
import type { Locale } from "@/lib/i18n/config";
import { formatMessage } from "@/lib/i18n/messages";
import { useHydrated } from "@/lib/use-hydrated";

interface AuthFormProps {
  readonly mode: "sign-in" | "sign-up";
  readonly locale: Locale;
  readonly messages: AuthMessages;
}

export function AuthForm({ mode, locale, messages }: AuthFormProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState("");

  const isSignUp = mode === "sign-up";
  const text = isSignUp ? messages.signUp : messages.signIn;
  const limits = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH };

  const send = async (): Promise<AuthResult> => {
    if (isSignUp) {
      const input = signUpSchema.safeParse({ name, email, password });
      return input.success ? signUp(input.data) : { ok: false, error: "invalid_input" };
    }
    const input = signInSchema.safeParse({ email, password });
    return input.success ? signIn(input.data) : { ok: false, error: "invalid_input" };
  };

  const fail = (code: AuthError) => setError(formatMessage(messages.errors[code], limits));

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");

    const result = await send();
    if (result.ok) {
      // The server now has a session for this browser: show the list.
      router.replace(`/${locale}`);
      router.refresh();
      return;
    }
    fail(result.error);
    inFlight.current = false;
    setBusy(false);
  };

  return (
    <form onSubmit={onSubmit} noValidate aria-describedby={error === "" ? undefined : "auth-error"}>
      <fieldset disabled={!hydrated} className="flex flex-col gap-4">
        {isSignUp ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-name" className="text-sm font-medium">
              {messages.fields.name}
            </label>
            <Input
              id="auth-name"
              name="name"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="auth-email" className="text-sm font-medium">
            {messages.fields.email}
          </label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="auth-password" className="text-sm font-medium">
            {messages.fields.password}
          </label>
          <Input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            required
            aria-describedby={isSignUp ? "auth-password-hint" : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {isSignUp ? (
            <p id="auth-password-hint" className="text-sm text-muted-foreground">
              {formatMessage(messages.fields.passwordHint, limits)}
            </p>
          ) : null}
        </div>
        {error === "" ? null : (
          <p id="auth-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} focusableWhenDisabled>
          {text.submit}
        </Button>
      </fieldset>
    </form>
  );
}
