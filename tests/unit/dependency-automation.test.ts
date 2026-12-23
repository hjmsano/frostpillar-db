import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const readGithubFile = (...segments: string[]): string => {
  return readFileSync(
    path.resolve(process.cwd(), '.github', ...segments),
    'utf8',
  );
};

void test('Dependabot is the only updater and groups updates', (): void => {
  const config = readGithubFile('dependabot.yml');
  const [npm = '', actions = ''] = config
    .split('- package-ecosystem:')
    .slice(1);

  assert.equal(existsSync('renovate.json'), false);
  assert.match(npm, /^ 'npm'/);
  assert.match(actions, /^ 'github-actions'/);
  for (const block of [npm, actions]) {
    assert.match(block, /directory: '\/'/);
    assert.match(block, /interval: 'daily'/);
    assert.match(block, /default-days: 5\n/);
  }
  assert.match(npm, /exclude:\n\s+- '@frostpillar\/\*'\n/);
  assert.match(
    npm,
    /npm-dev-minor-patch:\n\s+dependency-type: 'development'\n\s+update-types:\n\s+- 'minor'\n\s+- 'patch'\n/,
  );
  for (const name of ['typescript', '@types/node']) {
    assert.match(
      npm,
      new RegExp(
        `dependency-name: '${name}'\\n\\s+update-types:\\n\\s+- 'version-update:semver-major'`,
      ),
    );
  }
  assert.match(actions, /groups:\n\s+github-actions:\n\s+patterns:\n\s+- '\*'/);
});

void test('only runtime dependency updates lead to a package release', (): void => {
  const [npm = '', actions = ''] = readGithubFile('dependabot.yml')
    .split('- package-ecosystem:')
    .slice(1);

  assert.match(npm, /versioning-strategy: increase\n/);
  assert.match(npm, /prefix: 'fix'\n\s+prefix-development: 'chore'\n/);
  assert.match(actions, /prefix: 'chore'\n/);
});

void test('auto-merge runs only for Dependabot and never runs its code', (): void => {
  const workflow = readGithubFile('workflows', 'auto-merge.yml');

  assert.match(
    workflow,
    /^on:\n {2}push:\n {4}branches:\n {6}- 'dependabot\/\*\*'\n\n/m,
  );
  assert.match(workflow, /if: github\.actor == 'dependabot\[bot\]'/);
  assert.doesNotMatch(workflow, /uses:/);
});

void test('auto-merge requires CI and an up-to-date branch', (): void => {
  const workflow = readGithubFile('workflows', 'auto-merge.yml');
  const required = /REQUIRED_CHECK: (\S+)/.exec(workflow)?.[1] ?? '';
  const guard = workflow.indexOf('.behind_by');

  assert.ok(
    readGithubFile('workflows', 'ci.yml').includes(`\n  ${required}:\n`),
  );
  assert.match(workflow, /select\(\.name != env\.SELF_JOB\)/);
  assert.ok(guard > -1 && guard < workflow.indexOf('gh pr merge'));
});
