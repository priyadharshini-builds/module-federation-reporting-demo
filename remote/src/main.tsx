// Standalone entry so the remote can be developed on its own (http://localhost:5174).
import { createRoot } from 'react-dom/client';
import ReportPanel from './ReportPanel';

createRoot(document.getElementById('root')!).render(<ReportPanel mode="adapter" />);
