import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface GuideSpec {
  project: string;
  files: readonly string[];
  v017Sha256: string;
  v018Sha256: string;
}

// Archived fixtures: cf0711d for v0.17 and 7229cc7 for v0.18.
export const guideSpecs: readonly GuideSpec[] = [
  {
    project: "first-project",
    v017Sha256: "9c8aa505bdb7c51b032726958b66d67b38879966327593fce170deb63c5e6a17",
    v018Sha256: "c7c1dbacffe09976c52008e0d85cd600ae2cc97a84eab943c20172df2efcd2db",
    files: ["Cargo.toml", "rust-toolchain.toml", "src/area.masm", "src/main.rs"],
  },
  {
    project: "account-components",
    v017Sha256: "4a286342bc8302769b1a397395ddcb45271083330a643dc172583d0c895914d0",
    v018Sha256: "2b51889475e4525982b503cae7befbe063e5d1bc7955c583d53df94e2295f120",
    files: ["Cargo.toml", "rust-toolchain.toml", "masm/settings.masm", "masm/update.masm", "src/main.rs"],
  },
  {
    project: "note-scripts",
    v017Sha256: "a0305b7dc3e2dba7ad9a4eae48793004ff232fb4cc21b50174c36c025b74b174",
    v018Sha256: "efac9e10601952d6145cbe57a3118302e2fd285603b5dd5740e27345393c5385",
    files: ["Cargo.toml", "rust-toolchain.toml", "masm/set-value.masm", "src/main.rs"],
  },
];

function presentedSource(root: string, project: string, filename: string): string {
  const source = readFileSync(resolve(root, "tests/masm", project, filename), "utf8");
  // The note guide presents the runnable host; rejection tests remain in the fixture.
  const testStart = source.indexOf("\n#[cfg(test)]");
  if (project === "note-scripts" && filename === "src/main.rs" && testStart !== -1) {
    return source.slice(0, testStart).trimEnd();
  }
  return source.trimEnd();
}

export function checkGuideExamples(root: string): number {
  let checked = 0;
  for (const { project, files, v017Sha256, v018Sha256 } of guideSpecs) {
    const page = `builder/smart-contracts/masm/${project}.md`;
    const current = readFileSync(resolve(root, "docs", page), "utf8");
    for (const [version, hash] of [["0.17", v017Sha256], ["0.18", v018Sha256]]) {
      const versioned = readFileSync(resolve(root, `versioned_docs/version-${version}`, page), "utf8");
      assert.equal(createHash("sha256").update(versioned).digest("hex"), hash, `${project}: v${version} guide changed`);
    }

    const filenames: string[] = [];
    const sourceFences = /```(?:rust|masm|toml)([^\n]*)\n([\s\S]*?)\n```/g;
    for (const match of current.matchAll(sourceFences)) {
      const info = match[1];
      const snippet = match[2];
      assert.ok(info !== undefined && snippet !== undefined, "Incomplete source fence");
      const filename = info.match(/title="([^"]+)"/)?.[1];
      assert.ok(filename, `${project}: runnable source fence must name its file`);
      assert.ok(files.includes(filename), `${project}: unexpected source file ${filename}`);
      filenames.push(filename);
      assert.equal(
        snippet,
        presentedSource(root, project, filename),
        `${project}/${filename}: guide differs from executable source`,
      );
      checked++;
    }
    assert.deepEqual(
      filenames.sort(),
      [...files].sort(),
      `${project}: required source fence missing or duplicated`,
    );
  }
  assert.equal(checked, 13, "Expected all 13 executable/configuration source fences");
  return checked;
}

if (require.main === module) {
  const root = resolve(__dirname, "../..");
  const checked = checkGuideExamples(root);
  console.log(`Checked ${checked} current code blocks and six archived guides`);
}
