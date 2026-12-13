import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';

const host = '127.0.0.1';
const apiPort = 5133;
const webPort = 4200;

// Only report the owner. Never terminate a process that happens to use our port.
function windowsOwner(port) {
  if (process.platform !== 'win32') return '';
  const options = { encoding: 'utf8', windowsHide: true, timeout: 3000 };
  let pid;
  try {
    const sockets = execFileSync('netstat.exe', ['-ano', '-p', 'tcp'], options);
    for (const line of sockets.split(/\r?\n/)) {
      const [, address, remote, , owner] = line.trim().split(/\s+/);
      if ([`${host}:${port}`, `0.0.0.0:${port}`].includes(address) && remote === '0.0.0.0:0') {
        pid = Number(owner);
        const name = execFileSync('powershell.exe', [
          '-NoProfile', '-Command', `(Get-Process -Id ${pid}).ProcessName`,
        ], options).trim();
        return ` (PID ${pid}, ${name})`;
      }
    }
  } catch {
    // The listener may have exited between the bind check and the lookup.
  }
  return pid ? ` (PID ${pid})` : '';
}

async function checkPorts() {
  for (const port of [webPort, apiPort]) {
    const server = createServer();
    try {
      server.listen({ host, port, exclusive: true });
      await once(server, 'listening');
      server.close();
    } catch (error) {
      console.error(`[F5] Cannot bind ${host}:${port}: ${error.code}${windowsOwner(port)}`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log('[F5] Both ports are free.');
}

export async function waitReady() {
  const api = `http://${host}:${apiPort}`;
  const web = `http://${host}:${webPort}`;
  const checks = [
    [`${api}/Cars`, Array.isArray],
    [`${web}/`, null],
    [`${web}/Cars`, Array.isArray],
    [`${web}/Cars/statistics`, (total) => Number.isInteger(total) && total >= 0],
  ];
  const deadline = AbortSignal.timeout(90_000);
  let lastError;
  while (!deadline.aborted) {
    let url;
    try {
      for (const [endpoint, validate] of checks) {
        url = endpoint;
        const response = await fetch(url, {
          redirect: 'manual',
          signal: AbortSignal.any([deadline, AbortSignal.timeout(3000)]),
        });
        if (response.status !== 200) {
          await response.body?.cancel();
          throw new Error(`HTTP ${response.status}`);
        }
        if (validate) {
          if (!validate(await response.json())) throw new Error('Unexpected JSON value');
        } else {
          await response.text();
        }
      }
      console.log('[F5] API, Angular and both dashboard requests are ready.');
      return;
    } catch (error) {
      const reason = `${url} — ${error.cause?.code ?? error.message}`;
      if (reason !== lastError) console.log(`[F5] Waiting for ${reason}`);
      lastError = reason;
      if (!deadline.aborted) await sleep(500);
    }
  }
  throw new Error(`[F5] Startup timed out after 90 s. Last check: ${lastError}`);
}

export async function runCheck(command) {
  switch (command) {
    case 'check-ports':
      return checkPorts();
    case 'wait-ready':
      return waitReady();
    default:
      throw new Error('Expected check-ports or wait-ready');
  }
}

if (import.meta.main) await runCheck(process.argv[2]);
