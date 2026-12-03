import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './design-system/tokens.css';
import './design-system/componentes.css';
import './index.css';
import App from './App';
import { ProvedorApp } from './core/contexto';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProvedorApp>
      <App />
    </ProvedorApp>
  </StrictMode>,
);
