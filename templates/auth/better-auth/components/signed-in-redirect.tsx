import { redirect } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { getOwner } from "@/lib/identity";

/** Sends someone who is already signed in to their list. Shows nothing. */
export async function SignedInRedirect({ locale }: { locale: Locale }) {
  if ((await getOwner()) !== null) redirect(`/${locale}`);
  return null;
}
