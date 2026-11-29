import './polyfills';
import '@solana/wallet-adapter-react-ui/styles.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import { I18nProvider } from './contexts/I18nContext';
import { WalletContextProvider } from './contexts/WalletContext';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <I18nProvider>
      <WalletContextProvider>
        <App />
      </WalletContextProvider>
    </I18nProvider>
  </StrictMode>,
);
