import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface GuideSpec {
  project: string;
  files: readonly string[];
  v017Sha256: string;
}

// The v0.17 pages were verified against their own fixtures at cf0711d.
export const guideSpecs: readonly GuideSpec[] = [
  {
    project: "first-project",
    v017Sha256: "24a74b1913f05e9b7022470811dbb520fd02f5e02366da032dec249f155cc226",
    files: ["Cargo.toml", "rust-toolchain.toml", "src/area.masm", "src/main.rs"],
  },
  {
    project: "account-components",
    v017Sha256: "505da6b80e8fceac4cc48ce8ac9323f9ac71c34708efa5cd9ed1bf5d6e0d0d25",
    files: ["Cargo.toml", "rust-toolchain.toml", "masm/settings.masm", "masm/update.masm", "src/main.rs"],
  },
  {
    project: "note-scripts",
    v017Sha256: "fd2db6c3417267c08a41d92e9e0cd1e1614eff86d88eb9b28fd86db0055b6999",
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
  for (const { project, files, v017Sha256 } of guideSpecs) {
    const page = `builder/smart-contracts/masm/${project}.md`;
    const current = readFileSync(resolve(root, "docs", page), "utf8");
    const versioned = readFileSync(resolve(root, "versioned_docs/version-0.17", page), "utf8");
    assert.equal(
      createHash("sha256").update(versioned).digest("hex"),
      v017Sha256,
      `${project}: v0.17 guide changed`,
    );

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
  console.log(`Checked ${checked} current code blocks and three v0.17 guides`);
}
