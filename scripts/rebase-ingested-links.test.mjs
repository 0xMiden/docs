import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("freezes root-absolute, canonical and legacy docs links", () => {
  const root = mkdtempSync(join(tmpdir(), "miden-doc-links-"));
  try {
    mkdirSync(join(root, "builder/tutorials"), { recursive: true });
    mkdirSync(join(root, "builder/get-started"), { recursive: true });
    mkdirSync(join(root, "reference/miden-vm"), { recursive: true });
    writeFileSync(join(root, "builder/get-started/index.md"), "# Get started\n");
    writeFileSync(join(root, "reference/miden-vm/overview.md"), "# VM\n");
    const source = join(root, "builder/tutorials/example.md");
    writeFileSync(source, [
      "[root](/builder/get-started/#install)",
      "[canonical](https://docs.miden.xyz/builder/get-started/#install)",
      "[legacy](https://docs.miden.xyz/miden-vm/overview#inputs-and-outputs)",
      "",
    ].join("\n"));

    const result = spawnSync(process.execPath, [
      new URL("./rebase-ingested-links.mjs", import.meta.url).pathname,
      root,
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(source, "utf8"), [
      "[root](../get-started/index.md#install)",
      "[canonical](../get-started/index.md#install)",
      "[legacy](../../reference/miden-vm/overview.md#inputs-and-outputs)",
      "",
    ].join("\n"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("only missing v0.18 recipes resolve to the archive, including fragments", (t) => {
  const root = mkdtempSync(join(tmpdir(), "miden-recipe-links-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const recipes = "builder/tutorials/recipes/rust";
  mkdirSync(join(root, "version-0.17", recipes), { recursive: true });
  writeFileSync(join(root, "version-0.17", recipes, "counter.md"), "# Counter\n");

  for (const name of ["docs", "version-0.18", "version-other"]) {
    const tree = join(root, name);
    const guide = join(tree, "builder/tools/guide.md");
    mkdirSync(join(tree, "builder/tools"), { recursive: true });
    mkdirSync(join(tree, recipes), { recursive: true });
    writeFileSync(join(tree, recipes, "index.md"), "# Rust\n");
    const original = "../tutorials/recipes/rust/counter.md";
    const index = "[Rust](../tutorials/recipes/rust/index.md)";
    writeFileSync(guide, `${index} [Example](${original}#setup)\n`);
    const result = spawnSync(process.execPath, [
      new URL("./rebase-ingested-links.mjs", import.meta.url).pathname, tree,
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const target = name === "version-0.18" ? `versioned_docs/version-0.17/${recipes}/counter.md` : original;
    assert.equal(readFileSync(guide, "utf8"), `${index} [Example](${target}#setup)\n`);
  }
});
