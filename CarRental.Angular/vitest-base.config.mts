import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

// The workspace folder name contains a '#' (`Nauka C#`). Vite builds file URLs
// for externalised packages by concatenating paths, so RxJS under that folder
// would be loaded as "/node_modules/rxjs/..." with the project prefix treated
// as a URL fragment. A hash-free copy of RxJS is prepared by
// `scripts/prepare-unit-tests.mjs`; aliasing to it keeps the unit tests
// independent of that Vite limitation.
const rxjsRoot = join(process.env['TEMP'] ?? '/tmp', 'carrental-rxjs');

export default defineConfig({
  resolve: {
    alias: [
      { find: /^rxjs$/, replacement: join(rxjsRoot, 'dist/esm/index.js') },
      {
        find: /^rxjs\/operators$/,
        replacement: join(rxjsRoot, 'dist/esm/operators/index.js'),
      },
    ],
  },
});
