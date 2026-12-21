import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { loadUmdNaive, loadUmdWithSharedDeps } from './umd-loader';

type ViewerHandle = { update(o: ViewerOptions): void; destroy(): void };
type ViewerOptions = { title: string; rows: { region: string; amount: number }[] };
type LegacyReportViewer = {
  version: string;
  reactVersion: string;
  isSameReact(r: unknown): boolean;
  mount(el: HTMLElement, o: ViewerOptions): ViewerHandle;
};

export type LoadMode = 'naive' | 'adapter';

const SCRIPT_URL = `${import.meta.env.BASE_URL}legacy-report-viewer.umd.js`;

const SAMPLE: ViewerOptions = {
  title: 'Q4 revenue by region',
  rows: [
    { region: 'North America', amount: 482000 },
    { region: 'Europe', amount: 391500 },
    { region: 'APAC', amount: 277250 },
    { region: 'LATAM', amount: 98400 },
  ],
};

type Status =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; version: string; reactVersion: string; sameReact: boolean };

export default function ReportPanel({ mode }: { mode: LoadMode }) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'loading' });

  useEffect(() => {
    let handle: ViewerHandle | undefined;
    let cancelled = false;

    const load =
      mode === 'naive'
        ? loadUmdNaive<LegacyReportViewer>(SCRIPT_URL, 'LegacyReportViewer')
        : loadUmdWithSharedDeps<LegacyReportViewer>(SCRIPT_URL, 'LegacyReportViewer', {
            React,
            ReactDOMClient,
          });

    load
      .then((api) => {
        if (cancelled || !host.current) return;
        handle = api.mount(host.current, SAMPLE);
        setStatus({
          kind: 'ready',
          version: api.version,
          reactVersion: api.reactVersion,
          sameReact: api.isSameReact(React),
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      });

    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [mode]);

  return (
    <section className="panel">
      <header>
        <strong>reports/ReportPanel</strong> <span className="tag">remote :5174</span>{' '}
        <span className={`tag ${mode}`}>{mode === 'naive' ? 'plain <script> load' : 'shared-deps adapter'}</span>
      </header>

      {status.kind === 'loading' && <p>Loading legacy UMD bundle…</p>}
      {status.kind === 'error' && (
        <p className="error">
          <b>Failed:</b> {status.message}
        </p>
      )}
      {status.kind === 'ready' && (
        <p className="ok">
          LegacyReportViewer {status.version} running on React {status.reactVersion} · federated singleton:{' '}
          <b>{status.sameReact ? 'yes ✅' : 'no ❌ (duplicate React)'}</b>
        </p>
      )}

      <div ref={host} />
    </section>
  );
}
