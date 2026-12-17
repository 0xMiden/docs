---
title: "Set up agentic-template"
sidebar_label: "Set up agentic-template"
description: "Prepare prerequisites, recursively clone the official agentic-template workspace, and install its pinned toolchain and dependencies."
---

# Set up agentic-template

Use the official full-stack workspace for this journey. Complete these steps before running release checks or asking your agent to use installed SDK guidance.

## Prerequisites

| Tool | What to prepare |
| --- | --- |
| Git, Bash, curl | Needed to clone the workspace and run its installer |
| Node.js and npm | Install Node.js 24 with npm before setup |
| Rust/rustup | Use `1.100.1` for the host and `nightly-2026-09-01` with `rust-src` and `wasm32-wasip2` for the contracts. Keep both checked-in overrides |
| midenup and `miden` | Setup can install midenup with `cargo install midenup` and install the contract channel `0.17.0` from `project-template` |
| Yarn Classic 1 | Use `1.22.22`. Setup can install Yarn Classic through npm if missing |
| Python 3.11+ | Install separately for the optional agent-tools context checker and the Python local-node runner |
| Docker with Compose | Needed later for the disposable local-node check; it is not started by setup |

See [Miden toolchain installation](../get-started/setup/installation.md) for toolchain setup. Keep the checked-in Rust override, Miden manifest, and lockfiles.

## Clone the workspace

From the directory where you keep projects:

```bash
git clone --recurse-submodules https://github.com/0xMiden/agentic-template
cd agentic-template
```

Keep this shell at the workspace root for the rest of the journey. The clone initializes `project-template` and `frontend-template` at their checked-in commits.

For an existing clone that is missing its submodules, run this from its root before setup:

```bash
git submodule update --init --recursive
```

This initializes the recorded commits. Do not advance submodules to another branch during onboarding.

## Review and run setup

Inspect the installer before letting it change an existing development environment:

```bash
sed -n '1,240p' setup.sh
```

Then run it from the workspace root:

```bash
bash setup.sh
```

Setup can install missing Rust, midenup, and Yarn; it downloads the pinned Miden channel, runs the locked frontend dependency install, explicitly syncs SDK skills, and pre-builds both contracts. It needs network access and writes toolchains, dependencies, context files, and build outputs. It does not install Node or Python for you. Yarn 2+ or an incompatible existing midenup requires a separate fix before retrying.

Wait for `setup.sh: complete`. Only then continue to [Check your setup](templates.md), where `doctor`, installed-tool checks, and package-context checks belong. A successful install or skill sync alone does not establish that your agent discovered the guides or that app tests passed.

## Other starting points (optional)

The default journey uses agentic-template. If you only need one part of the stack, [project-template](https://github.com/0xMiden/project-template) provides the Rust contract project, and [frontend-template](https://github.com/0xMiden/frontend-template) provides the browser app. Follow their own setup instructions; the root journey helpers in this guide belong to agentic-template.

For an existing app, [add selected agent skills](tools.md) without replacing its source or project instructions.
