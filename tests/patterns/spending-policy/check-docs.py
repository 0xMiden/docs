"""Verify the guide's new code excerpts against the executed fixture."""
from hashlib import sha256
from pathlib import Path
import re

example = Path(__file__).resolve().parent
repo = example.parents[2]
current = repo / "docs/builder/smart-contracts/patterns.md"
# Archived fixtures: cf0711d for v0.17 and 7229cc7 for v0.18.
archived = {
    "0.17": "894d9dc08edfadb8f874237eafe8aeb076f97b83996d7a64573a2bfefb718766",
    "0.18": "348dde5b56dfa9301cabb2419e5d67554686a0d2799a19c02d965aa1f1ab38db",
}
for version, digest in archived.items():
    pinned = repo / f"versioned_docs/version-{version}/builder/smart-contracts/patterns.md"
    assert sha256(pinned.read_bytes()).hexdigest() == digest, f"v{version} Patterns guide changed"
section = current.read_text().split("## Spending policy {#spending-policy}\n", 1)[1]
section = section.split("## Security\n", 1)[0]
blocks = re.findall(r"```(?:masm|rust)\n(.*?)\n```", section, re.S)
masm = (example / "masm/policy.masm").read_text().rstrip()
rust = (example / "tests/policy.rs").read_text()
construction = rust[rust.index("    let asset = FungibleAsset::mock"):
                    rust.index("    let recipient = builder.add_existing_wallet")].rstrip()
assert blocks == [masm, construction], "Guide code differs from executable source"
for relative in ["index.md", "rust/index.md", "overview.md"]:
    current_text = (repo / "docs/builder/smart-contracts" / relative).read_text()
    assert "fixed spending allowances" in current_text
    for version in archived:
        pinned_text = (repo / f"versioned_docs/version-{version}/builder/smart-contracts" / relative).read_text()
        assert "fixed spending allowances" in pinned_text
print("PASS: both current excerpts match tested files and both archived guides are unchanged")
