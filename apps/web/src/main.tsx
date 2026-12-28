import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { auth, IS_DEMO, setTokenRefresher } from './api/client';
import { restoreDemoSession } from './demo/DemoUi';
import { queryClient } from './api/hooks';
import { App } from './App';
import { installLeaveGuard } from './lib/leave-guard';
import { supabase } from './services/supabaseClient';
import './styles/tokens.css';
import './styles/app.css';
import './styles/signature.css';
import './styles/screens.css';
import './styles/shell.css';
import './styles/home.css';
import './styles/routine.css';
import './styles/habits.css';
import './styles/finance.css';
import './styles/vault.css';

// Sincroniza o token com a sessão do Supabase em tempo real.
if (supabase) {
  const sb = supabase; // const para o TypeScript não ver null nas closures abaixo

  sb.auth.onAuthStateChange((_event, session) => {
    auth.set(session?.access_token ?? null);
  });

  // Injeta o refresher para que api() possa renovar o token em caso de 401.
  setTokenRefresher(async () => {
    const { data } = await sb.auth.refreshSession();
    return data.session?.access_token ?? null;
  });

  // Restaura a sessão persistida (se existir) ao carregar a página.
  sb.auth.getSession().then(({ data }) => {
    if (data.session) auth.set(data.session.access_token);
  });
}

// Demonstração: sem Supabase; a sessão é só "estou dentro da demo" (ver src/demo).
if (IS_DEMO) restoreDemoSession();

installLeaveGuard(window); // antes do roteador (ver leave-guard.ts)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
