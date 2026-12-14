import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const fixture = dirname(fileURLToPath(import.meta.url));
const repo = resolve(fixture, "../../..");
// The v0.17 guides were verified against their own fixture at cf0711d.
const pages = [
  {
    page: "transaction-scripts",
    files: ["expiry.masm", "tests/transaction_scripts.rs"],
    v017Sha256: "e3337c4a9fed208612f9bb43eb1b278393067d048cf776b547f1a39572ab6c40",
  },
  {
    page: "testing-mockchain",
    files: ["tests/mock_chain.rs"],
    v017Sha256: "611e0d3208cd3b690e3db890bfbc6877f200c2088051b6249ef196fc8dec0783",
  },
  {
    page: "debugging",
    files: ["tests/debugging.rs"],
    v017Sha256: "f007ccc17abc94d01c5a3a880f44f0c1ae765a64990f39c82d3ecdd7a5cd9bf5",
  },
];
let checked = 0;

for (const { page, files, v017Sha256 } of pages) {
  const path = `builder/smart-contracts/masm/${page}.md`;
  const current = readFileSync(resolve(repo, "docs", path), "utf8");
  const versioned = readFileSync(resolve(repo, "versioned_docs/version-0.17", path), "utf8");
  assert.equal(createHash("sha256").update(versioned).digest("hex"), v017Sha256, `${page}: v0.17 guide changed`);
  const blocks = [...current.matchAll(/```(?:rust|masm) title="([^"]+)"\n([\s\S]*?)\n```/g)];
  assert.deepEqual(blocks.map((match) => match[1]).sort(), files, `${page}: unexpected or missing source files`);
  for (const match of blocks) {
    assert.equal(match[2], readFileSync(resolve(fixture, match[1]), "utf8").trimEnd(), `${page}: ${match[1]} drifted`);
    checked++;
  }
}

assert.equal(checked, 4, "Expected all four executable source blocks");
console.log(`Verified ${checked} current source blocks and three v0.17 guides`);
