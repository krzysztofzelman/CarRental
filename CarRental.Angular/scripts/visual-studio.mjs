import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { waitReady } from './f5.mjs';

const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
  .filter(Boolean)
  .map((base) => join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'))
  .find((path) => existsSync(path));
if (!chrome) throw new Error('[F5] Google Chrome was not found.');

// Keep the listener in the process owned by the Visual Studio debugger.
process.env.PORT = '4200';
process.env.API_HOST = '127.0.0.1';
process.env.API_PORT = '5133';
await import('./serve-dist.mjs');
await waitReady();

const dashboard = 'http://127.0.0.1:4200/dashboard';
const browser = spawn(chrome, [dashboard], {
  detached: true,
  stdio: 'ignore',
});
await once(browser, 'spawn');
console.log(`[F5] Started Chrome (PID ${browser.pid}) for ${dashboard}`);
browser.unref();
