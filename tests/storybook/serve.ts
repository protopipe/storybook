import fs from 'node:fs';
import path from 'node:path';
import { createApplication } from '../../services/storybook/src/server.ts';
const base = path.resolve('.test-data'); fs.mkdirSync(base, { recursive: true });
const directory = fs.mkdtempSync(path.join(base, 'browser-'));
const server = createApplication({ dataDir: directory });
server.listen(Number(process.env.COCKPIT_TEST_PORT || 4173), '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => { fs.rmSync(directory, { recursive: true, force: true }); }));
