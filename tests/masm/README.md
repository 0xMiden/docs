# MASM v0.19 local validation fixtures

These fixtures compile, execute, and test the code in the [first project](../../docs/builder/smart-contracts/masm/first-project.md), [account component](../../docs/builder/smart-contracts/masm/account-components.md), and [note script](../../docs/builder/smart-contracts/masm/note-scripts.md) guides. They use Rust 1.98.1, protocol/standards/testing 0.19.0, and VM 0.36.7. Each project includes its own lockfile and runs independently of any enclosing Cargo workspace.

Run these checks locally before pushing changes to the MASM guides, the spending-policy guide, their fixtures, or the validation scripts. No GitHub Actions workflow runs this suite automatically.

Use Node.js 20.20.2 or later and Rust 1.98.1. Install the site dependencies once with `npm ci`. From the repository root:

```bash
npm run check:masm
node tests/masm/transaction-lab/check-guides.mjs
python3 tests/patterns/spending-policy/check-docs.py
cargo +1.98.1 run --locked --manifest-path tests/masm/first-project/Cargo.toml
cargo +1.98.1 run --locked --manifest-path tests/masm/account-components/Cargo.toml
cargo +1.98.1 run --locked --manifest-path tests/masm/note-scripts/Cargo.toml
cargo +1.98.1 test --locked --manifest-path tests/masm/note-scripts/Cargo.toml
cargo +1.98.1 test --locked --manifest-path tests/masm/regressions/Cargo.toml
cargo +1.98.1 test --locked --manifest-path tests/masm/transaction-lab/Cargo.toml
cargo +1.98.1 test --locked --manifest-path tests/patterns/spending-policy/Cargo.toml
```

Expected runner outputs are `area: 42`, `settings value: 7 -> 42`, and `settings value: 7 -> 42; note consumed`. The six note tests cover successful consumption, nonzero consumption arguments, empty/oversized storage, unexpected assets, and missing consumer authentication.

The additional regression suite checks field boundaries, missing account authentication, unavailable Settings procedures, consumption by a different authorized compatible account, and rejection of a second committed consumption.

The note fixture includes the account fixture's `settings.masm` source. Keep both directories together. MockChain exercises the transaction kernel with test accounts, signers, and testing proofs; these projects require no live node or account funding.

`npm run check:masm` runs strict TypeScript compilation, checker regressions, and source comparisons for all 13 current code blocks. Validation tooling lives in [`scripts/masm`](../../scripts/masm), using the docs site's existing npm dependencies. The four Cargo test suites contain 31 tests: six note tests, eight regressions, six transaction/testing/debugging tests, and eleven spending-policy tests.

The site's TypeScript compiler emits the checks into the ignored `.cache/masm-checks` directory; Node runs that output directly. No separate checker package or TypeScript runtime is needed. The checker regressions cover source drift, omitted or duplicate fences, malformed navigation metadata, guide order, and index pagination. The [transaction fixture](./transaction-lab/README.md) and [spending-policy fixture](../patterns/spending-policy/README.md) supply the remaining contract-guide validation.

The three guide checkers also verify the SHA-256 hashes of the v0.17 and v0.18 pages. To run the archived examples, use [7229cc7](https://github.com/0xMiden/docs/commit/7229cc78870ade7279fe92c59cdb087741bfec2f) for v0.18 and [cf0711d](https://github.com/0xMiden/docs/commit/cf0711dec48650f6482182916df997a2f31aa522) for v0.17.

When changing MASM navigation, the landing page, sidebars, or Docusaurus configuration, also build the site and check the generated sidebar order and landing-page pagination in Next and every release since v0.17:

```bash
npm run prepare:docs -- --snapshot 0.19
npm run build
npm run check:masm-navigation
```
