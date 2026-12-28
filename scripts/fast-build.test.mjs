import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadSiteConfig } from "@docusaurus/core/lib/server/config.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const fastConfig = "docusaurus.fast.config.ts";
const load = async (siteDir, customConfigFilePath) =>
  (await loadSiteConfig({ siteDir, customConfigFilePath })).siteConfig;
const docs = (config) => config.presets.find(([name]) => name === "classic")[1].docs;
const plugins = (config) => config.plugins.map((p) => Array.isArray(p) ? p[0] : p);

test("the fast build limits versions and skips search without changing production", async () => {
  const fast = await load(root, fastConfig);
  const full = await load(root);
  const [stable] = JSON.parse(readFileSync(join(root, "versions.json"), "utf8"));
  assert.deepEqual(docs(fast).onlyIncludeVersions, ["current", stable]);
  assert.equal(docs(full).onlyIncludeVersions, undefined);
  const isSearch = (name) => typeof name === "string" && name.includes("search");
  assert.ok(plugins(full).some(isSearch));
  assert.ok(!plugins(fast).some(isSearch));
  assert.ok(plugins(fast).includes("@docusaurus/plugin-client-redirects"));
  assert.equal(fast.onBrokenMarkdownLinks, "throw");
  assert.equal(fast.onBrokenLinks, "throw");
});

test("the fast cache is separate and respects disabled persistent caching", async () => {
  const config = await load(root, fastConfig);
  const plugin = plugins(config).find((p) => typeof p === "function")({ siteDir: root });
  const { cache } = plugin.configureWebpack({ cache: { type: "filesystem" } });
  assert.equal(cache.cacheDirectory, join(root, ".cache/docs-fast/webpack"));
  assert.ok(cache.buildDependencies.config.includes(join(root, ".cache/docs-fast/archive.json")));
  assert.equal(plugin.configureWebpack({ cache: false }).cache, undefined);
});

test("archive links preserve queries and anchors without masking missing files", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "miden-preview-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  copyFileSync(join(root, fastConfig), join(dir, fastConfig));
  writeFileSync(join(dir, "versions.json"), '["2.0", "1.0"]');
  writeFileSync(join(dir, "docusaurus.config.ts"), `export default {
    title: "Test", url: "https://example.org", baseUrl: "/",
    presets: [["classic", { docs: {} }]], plugins: []
  };`);
  mkdirSync(join(dir, ".cache/docs-fast"), { recursive: true });
  const archive = "versioned_docs/version-1.0/01-intro.md";
  const permalink = "https://example.org/1.0/welcome";
  writeFileSync(join(dir, ".cache/docs-fast/archive.json"), JSON.stringify({ [archive]: permalink }));
  const preview = await load(dir, fastConfig);
  const transform = docs(preview).beforeDefaultRemarkPlugins[0]();
  const children = [
    { type: "link", url: archive + "?lang=en#setup" },
    { type: "definition", url: archive },
    { type: "link", url: archive + ".missing" },
    { type: "link", url: "./intro.md" },
    { type: "code", value: archive },
  ];
  transform({ type: "root", children: [{ type: "paragraph", children }] });
  assert.equal(children[0].url, permalink + "?lang=en#setup");
  assert.equal(children[1].url, permalink);
  assert.equal(children[2].url, archive + ".missing");
  assert.equal(children[3].url, "./intro.md");
  assert.equal(children[4].value, archive);
});
