---
title: "Check your setup"
sidebar_label: "Check your setup"
description: "After agentic-template setup, verify source pins, installed tools, package guidance, and the context your coding agent actually loads."
---

# Check your setup

Complete [Set up agentic-template](setup.md) first, including the two subprojects and installer. The checks below assume that workspace and its dependencies exist. Run commands from its root unless a different directory is shown.

## Check the release

After setup completes, run from the agentic-template root. Keep the checked-in lockfiles and submodule pins:

```bash
bash scripts/journey.sh doctor
git -C project-template rev-parse HEAD
git -C frontend-template rev-parse HEAD
(cd project-template && rustc --version)
(cd project-template && cargo tree --locked -p miden-assembly --depth 0)
(cd frontend-template && node --version)
(cd frontend-template && yarn --version)
python3 --version
```

The Rust host assembles both MASM projects. Check each layer against its own version.

| Layer | Version |
| --- | --- |
| MASM assembler / package format | `miden-assembly 0.36.7` / 7 |
| Protocol / Rust client and store / VM | `0.19.0` / `0.19.1` / `0.36.7` |
| Disposable local-node components | `0.18.4`, digest-pinned |
| Web SDK, React, adapters and tooling | `0.19.1` |
| Host Rust | `1.100.1` |

The workspace pins `project-template` to `992b19fac4ac0b27874e8dad2be6d0eb8eec5a69` and `frontend-template` to `b7853f8a2f0d7b0807d339fa00757c8e14610c1f`. If either commit differs, check your [workspace revision and submodules](setup.md#clone-the-workspace) before continuing.

If you are upgrading an existing project, follow the [migration guide](../migration/index.md) and [test your compiled packages](../migration/10-rust-sdk-compiler.md) before syncing with public Testnet.

## Load the right instructions

Open the agent at the agentic-template root. Read the root `CLAUDE.md` and README, then the instructions in each subproject you will change. If your agent does not discover `CLAUDE.md` automatically, supply it explicitly.

| Agent | Project context | Skill location |
| --- | --- | --- |
| Codex | `AGENTS.md` and its referenced guides | `.agents/skills/` |
| Claude Code | `CLAUDE.md`, plus imported or directly referenced package guides | `.claude/skills/` |
| Cursor | Project instructions and selected skill files | `.cursor/skills/` |

Ask the agent to trace the two MASM files and their manifests through `integration/src/packages.rs` to `integration/tests/counter_test.rs`. Use the project’s MockChain and local-node guides. The Rust guest guides cover older contracts. File presence alone does not establish discovery. Claude hooks and slash commands are agent-specific; run build and test stages explicitly when your agent does not execute them.

## Reuse installed SDK guidance

In `frontend-template`, browser API instructions ship with the installed npm packages. Read their `AGENTS.md` and `skills/` directories under:

- `node_modules/@miden-sdk/miden-sdk`
- `node_modules/@miden-sdk/react`
- `node_modules/@miden-sdk/vite-plugin`

Keep those packages as the source for browser APIs. The optional [agent-tools bundle](tools.md) provides Rust, MASM, and protocol knowledge; it does not supply a duplicate frontend bundle.

An install or `prepare` exit can hide a failed context sync. [Check package guides, pointers, and copied skills](#optional-automated-context-check) before relying on automatic guidance. Use an agent-tools checkout that matches the template.

A useful first request:

> Read the project and installed package guides. Explain the app's state and transaction flow, identify missing prerequisites, and list the build and test commands with their working directories before changing code.

## Optional automated context check

For a file-based context check of this template, use Python 3.11+ and the [v0.19 agent-tools checker](https://github.com/0xMiden/agent-tools/tree/b746c50e25bb027bc78ab7510e2a9bc2c15b44a9). If you do not already have its checkout, clone it beside agentic-template while your shell remains at the agentic-template root:

```bash
git clone https://github.com/0xMiden/agent-tools.git ../agent-tools
```

Select the matching checker revision and check the installed frontend.

```bash
git -C ../agent-tools switch --detach b746c50e25bb027bc78ab7510e2a9bc2c15b44a9
python3 ../agent-tools/scripts/agent_tools.py check-consumer \
  --project frontend-template --profile web --agent codex \
  --docs-version 0.19 --docs-channel stable
```

This checker’s Rust profile requires the previous contract toolchain manifest. For the MASM project, check the host lockfile and both manifests, then run the [contracts stage](first-app.md#build-and-test-the-contracts). The Web check requires the installed dependencies from setup and compares exact declarations, resolved npm v2/v3 or Yarn v1 locks, guides/skills, copied skills, root guide pointers, and the `prepare` declaration. It expects version `0.19.1` of the core SDK, React package, Vite plugin, and initializer.

Use `--agent claude` or `--agent cursor` for those environments. Claude needs either an `@AGENTS.md` import or the package-guide pointers directly in `CLAUDE.md`. For the pinned template, `stable` describes the v0.19 release context. A `pending` docs status means the checker verified the project files only. Current/Next remains unstable.

Its JSON deliberately leaves live docs, assembly, and hook execution unverified. A passing file check is not evidence that an agent loaded instructions or a hook ran. Installing the extra agent-tools skill bundle is optional and is not required to run this checker.

## Repair missing frontend pointers

If the Web check reports missing package-guide pointers in the frontend’s root instructions, inspect the installed initializer. After reviewing its changes, run it in the frontend directory without changing your shell's workspace root:

```bash
(cd frontend-template && node node_modules/@miden-sdk/create/dist/cli.js)
git -C frontend-template diff
```

This is a write operation: it creates guide pointers, agent imports, the prepare declaration, and synced copies. Preserve project instructions and unrelated skills, review the diff, and repeat the context check. A `prepare` exit of zero alone is insufficient because the published hook can tolerate a sync failure.

Continue to [Build your first app](first-app.md) once the toolchain and the agent's context are ready. Use [Troubleshoot](recover.md) for a failed check.
