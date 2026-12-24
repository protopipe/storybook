import { createContext, createElement, useContext } from 'react';
import type { createBrowserAbi } from './index.ts';

type Host = Pick<ReturnType<typeof createBrowserAbi>, 'renderTemplate'>;
export const RfaHost = createContext<Host | null>(null);

/** Inline bridge for trusted, pre-registered RFAs in native React previews. */
export function Rfa({ id, data }: { id: string; data: unknown }) {
  const host = useContext(RfaHost);
  if (!host) throw new Error('Missing RfaHost for ' + id);
  const html = host.renderTemplate(id, data);
  return createElement('span', { dangerouslySetInnerHTML: { __html: html } });
}
