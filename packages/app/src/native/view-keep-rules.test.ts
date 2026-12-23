import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const MODULES = join(__dirname, "../../modules");

function kotlinSources(dir: string): string {
  if (!existsSync(dir)) return "";
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".kt"))
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n");
}

function readIfExists(file: string): string {
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

// Expo builds View() classes through reflection. expo-modules-core keeps the constructors of
// ExpoView subclasses only, so R8 strips any other view and the release app crashes on mount.
it("keeps every non-ExpoView native view through R8", () => {
  const checked: string[] = [];
  const unprotected: string[] = [];
  for (const name of readdirSync(MODULES)) {
    const android = join(MODULES, name, "android");
    const source = kotlinSources(join(android, "src/main"));
    const rules = readIfExists(join(android, "proguard-rules.pro"));
    const consumed = /consumerProguardFiles\s+['"]proguard-rules\.pro['"]/.test(
      readIfExists(join(android, "build.gradle")),
    );
    for (const [, view] of source.matchAll(/\bView\((\w+)::class\)/g)) {
      checked.push(view);
      const extendsExpoView = new RegExp(`class ${view}\\([^)]*\\)\\s*:\\s*ExpoView\\(`).test(
        source,
      );
      const kept = consumed && new RegExp(`-keep class [\\w.]+\\.${view} \\{`).test(rules);
      if (!extendsExpoView && !kept) unprotected.push(`${name}/${view}`);
    }
  }
  expect(checked).toContain("HardwareKeyboardSubmitView");
  expect(unprotected).toEqual([]);
});
