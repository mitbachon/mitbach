import '@fontsource/assistant/hebrew-400.css';
import '@fontsource/assistant/hebrew-600.css';
import '@fontsource/assistant/hebrew-700.css';
import '@fontsource/assistant/latin-400.css';
import '@fontsource/assistant/latin-600.css';
import '@fontsource/assistant/latin-700.css';
import '@fontsource/frank-ruhl-libre/hebrew-500.css';
import '@fontsource/frank-ruhl-libre/latin-500.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { init } from './store';
import './lib/install';
import { registerSW } from 'virtual:pwa-register';
import { useApp } from './store';
import './styles.css';

void init();
// a new version was published: offer it instead of reloading in the middle of work
const updateSW = registerSW({
  onNeedRefresh() { useApp.setState({ updateReady: () => { void updateSW(true); } }); },
});
createRoot(document.getElementById('root')!).render(<StrictMode><ErrorBoundary><App /></ErrorBoundary></StrictMode>);
