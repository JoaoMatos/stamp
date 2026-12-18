import { type AuthMode, AVAILABLE, type DeployTarget, type Locale, normalizeOptions, type Options } from "./options.ts";

/** Fixed, so a reference output only changes when the templates do. */
export const GOLDEN_NAME = "golden-app";

export interface Combination {
  readonly auth: AuthMode;
  readonly deploy: DeployTarget;
  readonly locale: Locale;
}

/** Every combination of options this version can generate. */
export function goldenCombinations(): Combination[] {
  const out: Combination[] = [];
  for (const auth of AVAILABLE.auth) {
    for (const deploy of AVAILABLE.deploy) {
      for (const locale of AVAILABLE.locale) out.push({ auth, deploy, locale });
    }
  }
  return out;
}

export function goldenKey(combination: Combination): string {
  return `auth=${combination.auth} deploy=${combination.deploy} locale=${combination.locale}`;
}

export function goldenOptions(combination: Combination): Options {
  return normalizeOptions({ name: GOLDEN_NAME, ...combination });
}
