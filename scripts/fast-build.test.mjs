import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadSiteConfig } from "@docusaurus/core/lib/server/config.js";

const siteDir = fileURLToPath(new URL("../", import.meta.url));
const { siteConfig: fast } = await loadSiteConfig({ siteDir, customConfigFilePath: "docusaurus.fast.config.ts" });
const { siteConfig: full } = await loadSiteConfig({ siteDir });
const docs = (config) => config.presets.find(([name]) => name === "classic")[1].docs;
const plugins = (config) => config.plugins.map((p) => Array.isArray(p) ? p[0] : p);

test("only the preview limits versions and skips search", () => {
  const [stable] = JSON.parse(readFileSync(join(siteDir, "versions.json"), "utf8"));
  assert.deepEqual(docs(fast).onlyIncludeVersions, ["current", stable]);
  assert.equal(docs(full).onlyIncludeVersions, undefined);
  const isSearch = (p) => typeof p === "string" && p.includes("search");
  assert.ok(plugins(full).some(isSearch));
  assert.ok(!plugins(fast).some(isSearch));
  assert.ok(plugins(fast).includes("@docusaurus/plugin-client-redirects"));
  assert.equal(fast.onBrokenMarkdownLinks, "throw");
  assert.equal(fast.onBrokenLinks, "throw");
});

test("the preview isolates the Webpack cache and respects disabled caching", () => {
  const preview = plugins(fast).find((p) => typeof p === "function")({ siteDir });
  const { cache } = preview.configureWebpack({ cache: { type: "filesystem" } });
  assert.equal(cache.cacheDirectory, join(siteDir, ".cache/docs-fast/webpack"));
  assert.ok(cache.buildDependencies.config.includes(join(siteDir, ".cache/docs-fast/archive.json")));
  assert.equal(preview.configureWebpack({ cache: false }).cache, undefined);
});

test("only known archive links are rewritten, preserving queries and fragments", () => {
  const source = "versioned_docs/version-1.0/01-intro.md";
  const url = "https://example.org/1.0/welcome";
  const rewrite = docs(fast).beforeDefaultRemarkPlugins[0]({ [source]: url });
  const children = [
    { type: "link", url: source + "?lang=en#setup" },
    { type: "definition", url: source },
    { type: "link", url: source + ".missing" },
    { type: "link", url: "./intro.md" },
  ];
  rewrite({ type: "root", children });
  assert.deepEqual(children.map((node) => node.url), [
    url + "?lang=en#setup", url, source + ".missing", "./intro.md",
  ]);
});
