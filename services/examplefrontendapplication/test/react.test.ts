import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createBrowserAbi } from '@protopipe/frontend-runtime';
import { RfaHost } from '@protopipe/frontend-runtime/react';
import StatusRow from '../src/molecules/status-row/v1/index.tsx';
import { compileCockpitTree } from '../src/build/cockpit.ts';

test('native React renders the registered Handlebars atom through the host', () => {
  const tree = compileCockpitTree();
  const abi = createBrowserAbi();
  const data = { label: 'A & B', value: '<script>' };
  const row = createElement(StatusRow, { data });
  const preview = () => renderToStaticMarkup(createElement(RfaHost.Provider, { value: abi }, row));
  assert.throws(() => renderToStaticMarkup(row), /Missing RfaHost/);
  assert.throws(preview, /RFA not found: atoms\/status-value\/v1/);
  for (const [id, source] of tree) abi.registerRfa(id, vm.runInNewContext(source));
  const value = '<strong>&lt;script&gt;</strong>';
  const start = '<div class="status-row"><span>A &amp; B</span>';
  assert.equal(preview(), start + '<span>' + value + '</span></div>');
  assert.equal(abi.renderTemplate('molecules/status-row/v1', data), start + value + '</div>');
  abi.registerRfa('atoms/status-value/v1', () => '<strong>Override</strong>');
  assert.match(preview(), /<strong>Override<\/strong>/);
});
