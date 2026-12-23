import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

interface PackageJsonShape {
  readonly engines: Readonly<Record<string, string>>;
  readonly packageManager: string;
  readonly devDependencies: Readonly<Record<string, string>>;
  readonly dependencies?: Readonly<Record<string, string>>;
}

const readRepoFile = (...segments: string[]): string => {
  return readFileSync(path.resolve(process.cwd(), ...segments), 'utf8');
};

const packageJson = JSON.parse(
  readRepoFile('package.json'),
) as PackageJsonShape;

void test('development uses Node 26 while the package supports Node 24', (): void => {
  assert.equal(readRepoFile('.nvmrc').trim(), 'v26');
  assert.equal(packageJson.engines.node, '>=24.0.0');
  assert.equal(packageJson.engines.pnpm, '>=10.0.0');
  assert.match(packageJson.devDependencies['@types/node'] ?? '', /^\^?24\./);

  const ci = readRepoFile('.github', 'workflows', 'ci.yml');
  assert.match(ci, /\n {2}lint-and-test:\n[\s\S]*node-version: 26\.x/);
  assert.match(ci, /\n {2}test-node-24:\n[\s\S]*node-version: 24\.x/);
  assert.match(
    readRepoFile('.github', 'workflows', 'ci-release.yml'),
    /node-version: 26\.x/,
  );
});

void test('pnpm 12 is pinned by SHA-512 and its settings live in pnpm-workspace.yaml', (): void => {
  assert.match(
    packageJson.packageManager,
    /^pnpm@12\.\d+\.\d+\+sha512\.[0-9a-f]{128}$/,
  );

  const settings = readRepoFile('pnpm-workspace.yaml');
  assert.match(settings, /^engineStrict: true$/m);
  assert.match(settings, /^minimumReleaseAge: 7200$/m);
  assert.match(settings, /^allowBuilds:\n {2}esbuild: true$/m);
  assert.equal(existsSync('.npmrc'), false);
});

void test('tsc is TypeScript 7 and tools import the TypeScript 6 API', (): void => {
  const installedVersion = (name: string): string => {
    const manifest = JSON.parse(
      readRepoFile('node_modules', name, 'package.json'),
    ) as { readonly version: string };
    return manifest.version;
  };

  assert.match(
    packageJson.devDependencies['typescript-7'] ?? '',
    /^npm:typescript@/,
  );
  assert.match(installedVersion('typescript-7'), /^7\./);
  assert.match(installedVersion('typescript'), /^6\./);
});
