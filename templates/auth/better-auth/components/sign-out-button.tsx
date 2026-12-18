"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/client";
import type { Locale } from "@/lib/i18n/config";

export function SignOutButton({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    setBusy(true);
    await signOut();
    // Whatever the answer, ask the server again: it decides who is signed in.
    router.replace(`/${locale}/sign-in`);
    router.refresh();
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={busy} focusableWhenDisabled onClick={onClick}>
      {label}
    </Button>
  );
}
