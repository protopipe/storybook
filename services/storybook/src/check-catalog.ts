import { discover } from './catalog.ts';
import { defaultSources } from './server.ts';
const applications = discover(defaultSources);
console.log(`Discovered ${applications.length} application(s), ${applications.reduce((sum, app) => sum + app.components.length, 0)} component(s).`);
