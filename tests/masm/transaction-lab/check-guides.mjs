import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const fixture = dirname(fileURLToPath(import.meta.url));
const repo = resolve(fixture, "../../..");
// Archived fixtures: cf0711d for v0.17 and 7229cc7 for v0.18.
const pages = [
  {
    page: "transaction-scripts",
    files: ["expiry.masm", "tests/transaction_scripts.rs"],
    v017Sha256: "3a04cdf6a0a87c056888b5940d1de86f567a00ea33fa0bd6fceff994ceccd81a",
    v018Sha256: "19c4f6dd5b6a51b8b2f8b20b4db0287d384d71835c993e5c5fe3f8e48b8ff912",
  },
  {
    page: "testing-mockchain",
    files: ["tests/mock_chain.rs"],
    v017Sha256: "611e0d3208cd3b690e3db890bfbc6877f200c2088051b6249ef196fc8dec0783",
    v018Sha256: "43cb3629bacd29482857208ba88dda0e86d558601497e8661e1330e04b67355d",
  },
  {
    page: "debugging",
    files: ["tests/debugging.rs"],
    v017Sha256: "f007ccc17abc94d01c5a3a880f44f0c1ae765a64990f39c82d3ecdd7a5cd9bf5",
    v018Sha256: "32c92f7f4af11423f7f1898572d45299f936d17a444e8fc9e8cdfc0e8152b3f1",
  },
];
let checked = 0;

for (const { page, files, v017Sha256, v018Sha256 } of pages) {
  const path = `builder/smart-contracts/masm/${page}.md`;
  const current = readFileSync(resolve(repo, "docs", path), "utf8");
  for (const [version, hash] of [["0.17", v017Sha256], ["0.18", v018Sha256]]) {
    const versioned = readFileSync(resolve(repo, `versioned_docs/version-${version}`, path), "utf8");
    assert.equal(createHash("sha256").update(versioned).digest("hex"), hash, `${page}: v${version} guide changed`);
  }
  const blocks = [...current.matchAll(/```(?:rust|masm) title="([^"]+)"\n([\s\S]*?)\n```/g)];
  assert.deepEqual(blocks.map((match) => match[1]).sort(), files, `${page}: unexpected or missing source files`);
  for (const match of blocks) {
    assert.equal(match[2], readFileSync(resolve(fixture, match[1]), "utf8").trimEnd(), `${page}: ${match[1]} drifted`);
    checked++;
  }
}

assert.equal(checked, 4, "Expected all four executable source blocks");
console.log(`Verified ${checked} current source blocks and six archived guides`);
