import type {createBrowserAbi} from '@protopipe/frontend-tooling/host';
declare global { interface Window { protopipeAbi: ReturnType<typeof createBrowserAbi>; } }
