import { spawn } from 'node:child_process';
import { build, preview } from 'vite';

let server;
if (!process.env.STRIKE_EXTERNAL_SERVER) {
  await build();
  server = await preview({ preview: { host: '127.0.0.1', port: 4173, strictPort: true } });
}
const cli = new URL('../node_modules/@playwright/test/cli.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', env: process.env });
const code = await new Promise(resolve => child.on('exit', resolve));
if (server) {
  server.httpServer.closeAllConnections?.();
  await new Promise(resolve => server.httpServer.close(resolve));
}
process.exitCode = code ?? 1;
