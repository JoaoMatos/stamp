import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { listTree, REPO_ROOT } from "./helpers.ts";

const TEMPLATES = join(REPO_ROOT, "templates");
const CODE = /\.(ts|tsx|mts|mjs|js|jsx)$/;

function templates(): Array<[string, string]> {
  return listTree(TEMPLATES).map((path) => [path, readFileSync(join(TEMPLATES, path), "utf8")]);
}

// Agents copy what they find. Every app starts from these files, so a
// shortcut here becomes the pattern that gets repeated. Type assertions and
// non-null assertions are refused by the generated app's own lint rules.
const SHORTCUTS: Array<[string, RegExp]> = [
  ["a lint suppression", /eslint-disable/],
  ["a TypeScript suppression", /@ts-(ignore|expect-error|nocheck)/],
  ["the `any` type", /(:\s*any\b|\bas\s+any\b|<any>|\bany\[\])/],
  ["a leftover marker", /\b(TODO|FIXME|XXX|HACK)\b/],
  ["commented-out code", /^\s*\/\/\s*(import|export|const|let|var|function|return|if|for|await)\b.*[;{(]\s*$/m],
];

test("templates contain no shortcuts for agents to copy", () => {
  for (const [path, content] of templates()) {
    if (!CODE.test(path)) continue;
    for (const [label, pattern] of SHORTCUTS) {
      const match = pattern.exec(content);
      assert.ok(match === null, `templates/${path} contains ${label}: ${match?.[0]}`);
    }
  }
});

test("templates are LF text files", () => {
  for (const [path, content] of templates()) {
    assert.ok(!content.includes("\r"), `templates/${path} has a carriage return`);
    assert.ok(content.endsWith("\n"), `templates/${path} does not end with a newline`);
    assert.ok(!content.includes("\uFFFD"), `templates/${path} is not valid UTF-8`);
  }
});

test("templates hold no real dotfiles, which package managers drop or rename", () => {
  for (const [path] of templates()) {
    assert.ok(!path.split("/").some((part) => part.startsWith(".")), `templates/${path}: use the dot_ prefix`);
  }
});

/** What each shared layer must not import, because only some apps have it. */
const ABSENT_FROM: ReadonlyArray<readonly [string, readonly string[]]> = [
  ["base/", ["@/lib/identity", "@/lib/items", "@/lib/auth", "@/lib/catalog", "@/components/item-list"]],
  // The list is shared by the modes with and without accounts, so it knows neither.
  ["features/items/", ["@/lib/auth", "@/lib/identity/session", "@/lib/identity/token", "better-auth"]],
];

test("a layer never imports from a layer that may be absent", () => {
  for (const [layer, forbidden] of ABSENT_FROM) {
    const files = templates().filter(([path]) => path.startsWith(layer));
    assert.ok(files.length > 0, `templates/${layer} has no files`);
    for (const [path, content] of files) {
      if (!CODE.test(path)) continue;
      for (const feature of forbidden) {
        assert.ok(!content.includes(feature), `templates/${path} imports ${feature}, which only some apps have`);
      }
    }
  }
});
