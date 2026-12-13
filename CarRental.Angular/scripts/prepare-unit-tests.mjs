import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Vite treats '#' as a URL fragment, so the workspace path
 * `D:\...\Nauka C#\CarRental\...` breaks external CommonJS dependencies in the
 * Vitest module runner. Unit tests therefore alias RxJS to this hash-free copy.
 */
const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const targetRoot = join(tmpdir(), 'carrental-rxjs');
const marker = join(targetRoot, '.source-version');

const sourcePackage = join(projectRoot, 'node_modules', 'rxjs', 'package.json');
const desiredVersion = JSON.parse(readFileSync(sourcePackage, 'utf8')).version;
const currentVersion = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : '';

if (currentVersion !== desiredVersion) {
  rmSync(targetRoot, { recursive: true, force: true });
  mkdirSync(targetRoot, { recursive: true });
  cpSync(join(projectRoot, 'node_modules', 'rxjs'), targetRoot, { recursive: true });
  mkdirSync(join(targetRoot, 'node_modules'), { recursive: true });
  cpSync(
    join(projectRoot, 'node_modules', 'tslib'),
    join(targetRoot, 'node_modules', 'tslib'),
    { recursive: true },
  );
  writeFileSync(marker, desiredVersion, 'utf8');
  console.log(`Prepared hash-free RxJS ${desiredVersion} for unit tests.`);
}
