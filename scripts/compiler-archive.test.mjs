import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { loadFreshModule } from "@docusaurus/utils";

const config = await loadFreshModule(resolve("docusaurus.config.ts"));
const [, archive] = config.plugins.find(plugin => plugin[1]?.id === "compiler-archive");
const [, { createRedirects }] = config.plugins.find(plugin => plugin[0] === "@docusaurus/plugin-client-redirects");

// Public paths at retirement. Deriving these from the remaining files would
// silently drop coverage when a page is accidentally deleted or renamed.
const paths = [
  "", "usage/", "usage/cargo-miden", "usage/midenc", "guides/",
  "guides/debugger", "guides/develop_miden_in_rust",
  "guides/develop_miden_rollup_accounts_and_note_scripts_in_rust",
  "guides/rust_to_wasm", "guides/wasm_to_masm",
];

function page(path) {
  const file = path === "" || path.endsWith("/") ? path + "index" : path;
  return readFileSync(resolve(archive.path, file + ".md"), "utf8");
}

test("the former Next paths stay on the standalone archive across releases", () => {
  assert.equal(archive.path, "archive/compiler");
  assert.equal(archive.routeBasePath, "archive/compiler");
  for (const path of paths) {
    assert.match(page(path), /^---/);
    assert.deepEqual(createRedirects("/archive/compiler/" + path), [
      "/next/reference/compiler/" + path,
      "/next/core-concepts/compiler/" + path,
    ]);
  }
});

test("v0.19 keeps its own aliases when it moves off the site root", () => {
  for (const path of paths) {
    const root = "/reference/compiler/" + path;
    const aliases = createRedirects(root);
    assert.deepEqual(new Set(aliases), new Set([
      "/compiler/" + path, "/core-concepts/compiler/" + path, "/design/compiler/" + path,
    ]));
    assert.deepEqual(new Set(createRedirects("/0.19" + root)), new Set([
      root, ...aliases, "/0.19/core-concepts/compiler/" + path,
    ]));
  }
});

test("the archived instructions and overview keep their original destinations", () => {
  assert.match(page("usage/cargo-miden"), /^##+ Naming$/m);
  assert.match(page("usage/midenc"), /^##+ Rust panic strategy$/m);
  assert.match(page("guides/debugger"), /cargo install miden-debug --version 0\.19\.0 --locked/);
  const overview = readFileSync("docs/reference/index.md", "utf8");
  for (const heading of ["Compiler", "Components", "Compilation pipeline"]) {
    const id = heading.toLowerCase().replaceAll(" ", "-");
    assert.ok(overview.includes(`id="${id}"`));
    assert.ok(overview.includes(`href="/archive/compiler/#${id}"`));
    assert.ok(page("").includes(`## ${heading}\n`));
  }
});
