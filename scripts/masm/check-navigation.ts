import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

type JsonObject = Record<string, unknown>;

const ownIds = ["first-project", "account-components", "note-scripts"]
  .map((page) => `builder/smart-contracts/masm/${page}`);
const indexId = "builder/smart-contracts/masm/index";

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function selectedVersion(value: unknown, expected: Set<string>): {
  name: string;
  sidebar: unknown[];
} | undefined {
  if (!isObject(value) || !isObject(value.version)) return undefined;
  const version = value.version;
  if (typeof version.version !== "string" || !expected.has(version.version)) return undefined;
  assert.ok(isObject(version.docsSidebars), `${version.version}: missing docsSidebars`);
  const sidebar = version.docsSidebars.builderSidebar;
  assert.ok(isArray(sidebar), `${version.version}: missing builderSidebar`);
  return { name: version.version, sidebar };
}

function categoryItems(items: unknown[], label: string, version: string): unknown[] {
  const category = items.find((item) =>
    isObject(item) && item.type === "category" && item.label === label,
  );
  assert.ok(isObject(category), `${version}: missing ${label} category`);
  assert.ok(isArray(category.items), `${version}: missing ${label} children`);
  return category.items;
}

function checkSidebar(sidebar: unknown[], version: string): void {
  const smartContracts = categoryItems(sidebar, "Smart Contracts", version);
  const masm = categoryItems(smartContracts, "MASM", version);
  const children = masm.map((item) => {
    assert.ok(isObject(item) && typeof item.docId === "string", `${version}: invalid MASM doc child`);
    return item.docId;
  });
  assert.deepEqual(children.slice(0, 3), ownIds, `${version}: wrong guide order`);
  for (const id of ownIds) {
    assert.equal(children.filter((child) => child === id).length, 1, `Duplicate guide: ${id}`);
  }
  assert.ok(!children.includes(indexId), "Duplicate index child");
}

function checkPagination(indexDocs: unknown[], version: string, stable: string): void {
  const directory = version === "current" ? "docs" : `versioned_docs/version-${version}`;
  const source = `@site/${directory}/${indexId}.md`;
  const index = indexDocs.find((doc) => isObject(doc) && doc.source === source);
  assert.ok(isObject(index), `${version}: missing MASM index metadata`);
  assert.ok(isObject(index.next), `${version}: missing MASM index Next link`);
  const prefix = version === "current" ? "/next" : version === stable ? "" : `/${version}`;
  assert.equal(index.next.permalink, `${prefix}/builder/smart-contracts/masm/first-project`);
}

export function checkNavigation(root: string): void {
  const versions = readJson(resolve(root, "versions.json"));
  assert.ok(isArray(versions) && versions.every((name) => typeof name === "string"), "Invalid versions.json");
  const stable = versions[0];
  // The three MASM guides first shipped in v0.17. Versions are newest first.
  const firstRelease = versions.indexOf("0.17");
  assert.ok(stable && firstRelease !== -1, "Missing v0.17 in versions.json");
  const expected = new Set(["current", ...versions.slice(0, firstRelease + 1)]);
  const metadata = resolve(root, ".docusaurus/docusaurus-plugin-content-docs/default");
  const indexDocs = readdirSync(metadata)
    .filter((file) => file.includes("masm-index-") && file.endsWith(".json"))
    .map((file) => readJson(resolve(metadata, file)));
  const checked = new Set<string>();
  for (const filename of readdirSync(resolve(metadata, "p"))) {
    if (!filename.endsWith(".json")) continue;
    const version = selectedVersion(readJson(resolve(metadata, "p", filename)), expected);
    if (!version) continue;
    assert.ok(!checked.has(version.name), `Duplicate version metadata: ${version.name}`);
    checkSidebar(version.sidebar, version.name);
    checkPagination(indexDocs, version.name, stable);
    checked.add(version.name);
  }
  for (const name of expected) {
    assert.ok(checked.has(name), `Missing version metadata: ${name}`);
  }
}

if (require.main === module) {
  const root = resolve(__dirname, "../..");
  checkNavigation(root);
  console.log("Checked MASM order, unique index, and landing-page pagination for Next and releases since v0.17");
}
