import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { initPWAInstallCapture } from './hooks/usePWAInstall.ts';
import './index.css';

initPWAInstallCapture();
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
