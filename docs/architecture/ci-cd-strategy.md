# CI/CD Strategy

## Overview

frostpillar-db uses GitHub Actions for continuous integration and release automation. All workflows run on `ubuntu-latest`. Development and releases use Node.js 26 and pnpm 12. See [spec 04](../specs/04-toolchain-and-dependency-automation.md) for the toolchain and update rules.

## Workflows

### CI (`ci.yml`)

Runs on pull requests and on pushes to `main`. A second job, `test-node-24`, runs `pnpm test` on Node.js 24, the oldest version the package supports.

| Step           | Command                                           |
| -------------- | ------------------------------------------------- |
| Install        | `pnpm install --frozen-lockfile`                  |
| Quality checks | `pnpm check` (typecheck + lint + test + textlint) |

The CI workflow is the quality gate — every branch must pass before merging.

### Auto-merge (`auto-merge.yml`)

Merges Dependabot pull requests when all checks pass and the branch is up to date with `main`. It runs for no other pull requests.

### Release (`ci-release.yml`)

Runs on pushes to `main`. Uses [Release Please](https://github.com/googleapis/release-please) for automated versioning and changelog generation.

**Release Please phase:**

1. On each push to `main`, Release Please creates or updates a release PR with version bumps and changelog entries.
2. When the release PR is merged, Release Please creates a GitHub release with a version tag.

**Publish phase** (runs only when a release is created):

| Step                  | Details                                                          |
| --------------------- | ---------------------------------------------------------------- |
| Quality checks        | `pnpm check`                                                     |
| Build                 | `pnpm build:all` (ESM + CJS + browser bundles)                   |
| GitHub release assets | Upload `frostpillar-db.min.js` and `frostpillar-db-core.min.js`  |
| Publish to npm        | `pnpm publish --no-git-checks` via npm Trusted Publishing (OIDC) |

### Configuration Files

| File                            | Purpose                                                |
| ------------------------------- | ------------------------------------------------------ |
| `release-please-config.json`    | Release Please settings (release type, changelog path) |
| `.release-please-manifest.json` | Current version tracker                                |
| `.github/dependabot.yml`        | Dependency update schedule, cooldown and grouping      |

## Branch Strategy

| Branch           | Purpose                                                                     |
| ---------------- | --------------------------------------------------------------------------- |
| `main`           | Stable branch. Release Please targets this branch.                          |
| `prep-*`         | Preparation branches for grouping related changes before merging to `main`. |
| Feature branches | Short-lived branches for individual features or fixes.                      |

## Package Registry

frostpillar-db and its dependencies are published to **npm** under the `@frostpillar` scope.

| Package                                   | Registry | Scope          |
| ----------------------------------------- | -------- | -------------- |
| `frostpillar-db`                          | npm      | — (unscoped)   |
| `@frostpillar/frostpillar-storage-engine` | npm      | `@frostpillar` |

## Required Secrets

| Secret         | Used by       | Purpose                                              |
| -------------- | ------------- | ---------------------------------------------------- |
| `GITHUB_TOKEN` | All workflows | Checkout, release creation, asset upload, auto-merge |

pnpm publishes through npm Trusted Publishing, which needs no npm token.
