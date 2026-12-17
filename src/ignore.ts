/**
 * Matcher for the small subset of `.gitignore` syntax that Stamp writes.
 * See IGNORE_PATTERNS in manifest.ts for the supported forms.
 */

interface Rule {
  readonly anchored: boolean;
  readonly directoryOnly: boolean;
  readonly name: RegExp;
}

function compile(pattern: string): Rule {
  const anchored = pattern.startsWith("/");
  const directoryOnly = pattern.endsWith("/");
  const body = pattern.slice(anchored ? 1 : 0, directoryOnly ? -1 : undefined);
  if (body === "" || body.includes("/") || /[?[\]!\\]/.test(body)) {
    throw new Error(`Unsupported ignore pattern: ${pattern}`);
  }
  const source = body
    .split("*")
    .map((literal) => literal.replace(/[.+^${}()|]/g, "\\$&"))
    .join("[^/]*");
  return { anchored, directoryOnly, name: new RegExp(`^${source}$`) };
}

export type IgnoreMatcher = (path: string, isDirectory: boolean) => boolean;

/**
 * Build a matcher. `path` is relative to the project root with `/`
 * separators. A path is ignored when one of its segments matches an ignore
 * pattern, unless the path itself matches a keep pattern.
 */
export function createIgnoreMatcher(ignore: readonly string[], keep: readonly string[]): IgnoreMatcher {
  const ignoreRules = ignore.map(compile);
  const keepRules = keep.map(compile);

  const matches = (rules: readonly Rule[], path: string, isDirectory: boolean): boolean => {
    const segments = path.split("/");
    return segments.some((segment, index) => {
      const isLast = index === segments.length - 1;
      const segmentIsDirectory = !isLast || isDirectory;
      return rules.some(
        (rule) =>
          rule.name.test(segment) && (!rule.anchored || index === 0) && (!rule.directoryOnly || segmentIsDirectory),
      );
    });
  };

  return (path, isDirectory) => matches(ignoreRules, path, isDirectory) && !matches(keepRules, path, isDirectory);
}
