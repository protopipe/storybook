import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
fs.mkdirSync('reports', { recursive: true });
const result = spawnSync(process.execPath, ['--import', 'tsx', path.resolve('node_modules/@cucumber/cucumber/bin/cucumber.js'), ...process.argv.slice(2)], { stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
