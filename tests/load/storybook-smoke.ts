import http from 'k6/http';
import { check, sleep } from 'k6';
import type { Options } from 'k6/options';
export const options: Options = { vus: 2, duration: '10s', thresholds: {
  'http_req_failed{phase:main}': ['rate<0.01'], 'http_req_duration{phase:main}': ['p(95)<500'], checks: ['rate==1'],
} };
const base = __ENV.STORYBOOK_BASE_URL || 'http://localhost:3000';
export function setup(): void {
  for (let attempt = 0; attempt < 60; attempt++) {
    const response = http.get(`${base}/api/catalog`, { tags: { phase: 'setup' }, timeout: '2s' });
    if (response.status === 200) return;
    sleep(1);
  }
  throw new Error('Storybook catalog did not become ready');
}
export default function (): void {
  const response = http.get(`${base}/api/catalog`, { tags: { phase: 'main' } });
  check(response, { 'catalog is available': r => r.status === 200, 'example Page RFA is discoverable': r => r.json('applications.0.components.0.kind') === 'rfa' });
}
