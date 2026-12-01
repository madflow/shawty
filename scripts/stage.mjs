import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAllDocuments } from "yaml";

const [name, dir] = process.argv.slice(2);
const projects = {
  "@repo/web": "apps/web",
  "@repo/database": "packages/database",
  "@repo/cli": "packages/cli",
};
assert(Object.hasOwn(projects, name) && dir);
const target = resolve(dir);
mkdirSync(dirname(target), { recursive: true });
const staging = mkdtempSync(resolve(dirname(target), ".stage-"));
const backup = `${target}.old-${process.pid}`;
const yaml = (file, importer) => {
  const documents = parseAllDocuments(readFileSync(file, "utf8"));
  assert(
    documents.every((document) => !document.errors.length),
    "Unrecognized lockfile",
  );
  const matches = documents
    .map((document) => document.toJS())
    .filter((value) => Object.hasOwn(value.importers ?? {}, importer));
  assert.equal(matches.length, 1, "Ambiguous or missing lockfile importer");
  return matches[0];
};

// Compare each dependency edge (including peer-qualified refs), not just package versions.
function graph(lock, importer) {
  assert.equal(lock.lockfileVersion, "9.0");
  const edges = new Map();
  function visit(parent, node, from) {
    assert(node, `Missing node: ${parent}`);
    if (edges.has(parent)) return;
    edges.set(parent, []);
    for (const [kind, deps] of Object.entries({
      required: node.dependencies,
      optional: node.optionalDependencies,
    })) {
      for (const [dep, ref] of Object.entries(deps ?? {})) {
        // Drizzle records its optional build-time pg typings in the lock, but deploy omits them.
        if (kind === "optional" && dep === "@types/pg") continue;
        const version = typeof ref === "string" ? ref : ref.version;
        const workspaceFile = version.startsWith(`${dep}@file://`);
        if (version.startsWith("link:") || workspaceFile) {
          const depPath = relative(
            process.cwd(),
            workspaceFile
              ? fileURLToPath(version.slice(dep.length + 1))
              : resolve(from, version.slice(5)),
          );
          const child = workspaceFile ? lock.snapshots[version] : lock.importers[depPath];
          const childId = `workspace:${depPath}`;
          edges.get(parent).push([kind, dep, childId]);
          visit(childId, child, depPath);
        } else {
          const childId = `${dep}@${version}`;
          const integrity = lock.packages[childId.split("(")[0]]?.resolution?.integrity;
          assert(integrity, `Missing integrity for ${childId}`);
          edges.get(parent).push([kind, dep, childId, integrity]);
          visit(childId, lock.snapshots[childId], from);
        }
      }
    }
    edges.get(parent).sort();
  }
  visit("root", lock.importers[importer], importer);
  return [...edges].sort(([a], [b]) => a.localeCompare(b));
}

try {
  const result = spawnSync(
    "pnpm",
    // Legacy deploy re-resolves from registry metadata even after a frozen install.
    // Modern deploy extracts a subset of the verified lock; compare it before promotion.
    [
      "--filter",
      name,
      "--prod",
      "deploy",
      "--offline",
      "--config.inject-workspace-packages=true",
      "--config.trust-lockfile=true",
      staging,
    ],
    { stdio: "inherit" },
  );
  assert.equal(result.status, 0, "Offline production deploy failed");
  const expected = graph(yaml("pnpm-lock.yaml", projects[name]), projects[name]);
  const installedLock = resolve(staging, "node_modules/.pnpm/lock.yaml");
  const actual = graph(yaml(installedLock, "."), ".");
  assert.deepEqual(actual, expected, "Production dependency graph drifted");
  for (const metadata of [
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "node_modules/.modules.yaml",
    "node_modules/.pnpm/lock.yaml",
  ]) {
    rmSync(resolve(staging, metadata), { force: true });
  }
  if (name === "@repo/cli") {
    assert(
      readFileSync(resolve(staging, "dist/cli.js"), "utf8").startsWith("#!/usr/bin/env node\n"),
    );
    const help = spawnSync(process.execPath, ["dist/cli.js", "--help"], {
      cwd: staging,
      encoding: "utf8",
    });
    assert(help.status === 0 && help.stdout.includes("Usage: shawty"));
  }
  if (existsSync(target)) renameSync(target, backup);
  try {
    renameSync(staging, target);
  } catch (error) {
    if (existsSync(backup)) renameSync(backup, target);
    throw error;
  }
  rmSync(backup, { recursive: true, force: true });
  console.log(`Verified and staged ${name} at ${basename(target)}.`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
