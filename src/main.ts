import { constants } from 'node:fs';
import { access, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { loadConfig } from './config.ts';
import { PolitoClient } from './polito.ts';
import { createServer } from './server.ts';
import { Service } from './service.ts';

const config = loadConfig();
const client = new PolitoClient({
  ...config.polito,
  dataDir: config.dataDir,
  gapMs: config.upstreamGapMs,
});

// Checked before init(), which reads session.json from there. Without a writable data folder the token is never saved, so every restart
// logs in to PoliTO again and a login pause doesn't survive it. In Docker
// that happens when ./data belongs to another user than the container's.
try {
  await mkdir(config.dataDir, { recursive: true, mode: 0o700 });
  await access(config.dataDir, constants.W_OK | constants.X_OK);
} catch (err) {
  console.error(
    `cannot write ${path.resolve(config.dataDir)} (${(err as NodeJS.ErrnoException).code ?? err}): it must be writable by UID ${process.getuid?.()}, for example with chown`,
  );
  process.exit(1);
}
await client.init();

const service = new Service(client, { noticesTtlMs: config.noticesTtlMs });
const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`);
const server = createServer({ service, client, apiToken: config.apiToken, log });

server.listen(config.port, config.host, () => {
  log(`listening on http://${config.host}:${config.port}`);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
