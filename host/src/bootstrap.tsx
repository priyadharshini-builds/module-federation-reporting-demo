import { lazy, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const ReportPanel = lazy(() => import('reports/ReportPanel'));

function App() {
  const [mode, setMode] = useState<'naive' | 'adapter'>('naive');

  return (
    <main>
      <h1>Module Federation × legacy UMD component</h1>
      <p className="lead">
        The <code>reports</code> remote embeds a pre-ESM reporting component. React is shared as a federated
        singleton, so the UMD bundle can't find <code>window.React</code> unless we hand it over.
      </p>

      <div className="toggle">
        <button className={mode === 'naive' ? 'active' : ''} onClick={() => setMode('naive')}>
          1 · Plain &lt;script&gt; load
        </button>
        <button className={mode === 'adapter' ? 'active' : ''} onClick={() => setMode('adapter')}>
          2 · Shared-deps adapter
        </button>
      </div>

      <Suspense fallback={<p>Loading remote…</p>}>
        <ReportPanel key={mode} mode={mode} />
      </Suspense>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
