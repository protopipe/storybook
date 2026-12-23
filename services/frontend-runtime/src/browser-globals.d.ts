import type {createBrowserAbi} from './index.ts';
declare global { interface Window { protopipeAbi: ReturnType<typeof createBrowserAbi>; } }
