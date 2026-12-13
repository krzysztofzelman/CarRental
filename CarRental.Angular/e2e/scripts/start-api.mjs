import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const angularRoot = fileURLToPath(new URL('../..', import.meta.url));
const repoRoot = join(angularRoot, '..');
const apiProject = join(repoRoot, 'CarRental.Api');
const apiDll = join(apiProject, 'bin', 'Debug', 'net10.0', 'CarRental.Api.dll');
const apiUrl = 'http://127.0.0.1:5133';

// Schema copied from CarRental.Api/Migrations/20261202204014_InitialCreate.cs.
// The API does not run migrations itself, so the E2E suite creates its own
// deterministic database instead of copying the developer's carrental.db.
const SCHEMA = `
CREATE TABLE "Cars" (
  "Id" INTEGER NOT NULL CONSTRAINT "PK_Cars" PRIMARY KEY AUTOINCREMENT,
  "Brand" TEXT NOT NULL,
  "Model" TEXT NOT NULL,
  "DailyPrice" TEXT NOT NULL,
  "IsAvailable" INTEGER NOT NULL
);
`;

const FIXTURES = [
  ['FIXTURE-ALPHA', 'Sedan', '150.00', 1],
  ['FIXTURE-ALPHA', 'Wagon', '175.25', 0],
  ['FIXTURE-BETA', 'Coupe', '99.99', 1],
  ['FIXTURE-BETA', 'Compact', '89.50', 1],
  ['FIXTURE-GAMMA', 'Van', '210.00', 0],
];

if (!existsSync(apiDll)) {
  console.error(`[e2e] Missing API build output: ${apiDll}`);
  console.error('[e2e] Run: dotnet build CarRental.Api\\CarRental.Api.csproj');
  process.exit(1);
}

if (await isPortBusy()) {
  console.error(`[e2e] ${apiUrl} is already in use. Stop the existing API before running E2E tests.`);
  process.exit(1);
}

// Playwright force-kills web servers on Windows, so a best-effort exit handler
// is not enough. A fixed directory with a marker lets the next run remove a
// leftover from a previous, interrupted run before creating a fresh one.
const tempRoot = join(tmpdir(), 'carrental-e2e');
const marker = join(tempRoot, '.carrental-e2e-run');
removeStaleRuns();
rmSync(tempRoot, { recursive: true, force: true });
mkdirSync(tempRoot, { recursive: true });
writeFileSync(marker, 'CarRental.Angular E2E temporary data\n', 'utf8');

const databasePath = join(tempRoot, 'carrental.db');
const database = new DatabaseSync(databasePath);
database.exec(SCHEMA);
const insert = database.prepare(
  'INSERT INTO "Cars" ("Brand", "Model", "DailyPrice", "IsAvailable") VALUES (?, ?, ?, ?)',
);
for (const fixture of FIXTURES) {
  insert.run(...fixture);
}
database.close();

console.log(`[e2e] Fresh SQLite database with fixtures: ${databasePath}`);
console.log('[e2e] The original CarRental.Api database is not used by these tests.');

const child = spawn(
  'dotnet',
  [apiDll, '--urls', apiUrl, '--environment', 'Development'],
  {
    cwd: tempRoot,
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      Logging__LogLevel__Default: 'Warning',
    },
  },
);

let stopping = false;
let cleaned = false;

function stop() {
  if (stopping) {
    return;
  }
  stopping = true;
  child.kill();
}

function cleanup() {
  if (cleaned) {
    return;
  }
  cleaned = true;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      rmSync(tempRoot, { recursive: true, force: true });
      return;
    } catch {
      // Windows may briefly keep SQLite files locked while the process exits.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
  console.warn(`[e2e] Could not remove ${tempRoot}; delete it manually.`);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('exit', cleanup);

child.on('exit', (code) => {
  console.log(`[e2e] API exited with code ${code ?? 0}.`);
  cleanup();
  process.exit(code ?? 0);
});

async function isPortBusy() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    await fetch(`${apiUrl}/Cars`, { signal: controller.signal });
    clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
}

/** Removes temp directories created by earlier runs of this exact script. */
function removeStaleRuns() {
  const base = tmpdir();
  for (const name of readdirSync(base)) {
    if (!name.startsWith('carrental-e2e')) {
      continue;
    }
    const candidate = join(base, name);
    try {
      if (!statSync(candidate).isDirectory()) {
        continue;
      }
      // Only touch directories this script created; older leftovers from other
      // tools do not carry the marker and are left alone.
      if (!existsSync(join(candidate, '.carrental-e2e-run'))) {
        continue;
      }
      rmSync(candidate, { recursive: true, force: true });
      console.log(`[e2e] Removed stale temporary directory: ${candidate}`);
    } catch {
      // Another process may be using it; the fixed path will fail loudly later.
    }
  }
}
