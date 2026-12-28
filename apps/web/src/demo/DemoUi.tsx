/** Peças de interface que só aparecem na demonstração (build `--mode demo`). */
import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { auth } from '../api/client';
import '../styles/produto.css';
import { DEMO_VAULT } from './constants';

const SESSION_KEY = 'planlife.demo.session';

/** Mantém o visitante dentro da demo ao recarregar a aba. */
export function restoreDemoSession() {
  try {
    if (sessionStorage.getItem(SESSION_KEY) === '1') auth.set('demo');
  } catch {
    /* sessionStorage indisponível: pede para entrar de novo */
  }
}

export function enterDemo() {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    /* segue sem lembrar */
  }
  auth.set('demo');
}

export function leaveDemo() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* nada */
  }
  auth.set(null);
}

/** Apaga o banco do navegador e recarrega com os dados de exemplo. */
export async function restartDemo() {
  if (import.meta.env.VITE_DEMO !== '1') return; // fora da demo o Vite remove o import abaixo
  const { resetDemo } = await import('./server');
  await resetDemo();
  window.location.reload();
}

/** Corpo do cartão de entrada: explica a demo e entra com um clique, sem conta. */
export function DemoLoginBody() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function start() {
    setBusy(true);
    setError('');
    try {
      if (import.meta.env.VITE_DEMO !== '1') return; // fora da demo o Vite remove o import abaixo
      // Na primeira visita cria o banco no navegador e os dados de exemplo (alguns segundos).
      const { backend } = await import('./server');
      await backend();
      enterDemo();
    } catch (err) {
      console.error(err);
      setError('Não foi possível preparar a demonstração neste navegador. Tente recarregar a página.');
      setBusy(false);
    }
  }
  return (
    <div className="form" style={{ marginTop: 24 }}>
      <p className="form-info" role="note">
        Esta é uma <strong>demonstração</strong>: o sistema roda inteiro no seu navegador, com dados de exemplo fictícios. Nada é enviado para um servidor; o
        que você mudar fica salvo só neste navegador.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn primary lg block" disabled={busy} onClick={start}>
        {busy ? (
          <>
            <span className="spinner" /> Preparando os dados de exemplo…
          </>
        ) : (
          'Entrar na demonstração'
        )}
      </button>
      <p className="hint secondary">
        <strong>Cofre:</strong> palavra mestre <code>{DEMO_VAULT.master}</code> e código 2FA <code>{DEMO_VAULT.code}</code>. As senhas guardadas são inventadas.
      </p>
      <p className="hint secondary" style={{ textAlign: 'center' }}>
        Desligados aqui: assistente de IA e voz e integrações (chaves de API, OAuth e MCP).
      </p>
    </div>
  );
}

/** Selo discreto no topo da tela, que pode ser dispensado. */
export function DemoBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="update-banner" role="status" style={{ top: 'auto', bottom: 'calc(var(--s-3) + env(safe-area-inset-bottom))', color: 'var(--label-2)' }}>
      <FlaskConical size={14} aria-hidden />
      <span>Demonstração · dados fictícios salvos no seu navegador</span>
      <button type="button" className="icon-btn sm" aria-label="Dispensar aviso" onClick={() => setOpen(false)}>
        <X size={14} />
      </button>
    </div>
  );
}

/** No Cofre trancado: mostra o acesso de demonstração e preenche os campos com um clique. */
export function DemoVaultHint({ onFill }: { onFill: (master: string, code: string) => void }) {
  return (
    <p className="form-info" role="note">
      Demonstração: palavra mestre <code>{DEMO_VAULT.master}</code> e código <code>{DEMO_VAULT.code}</code>.{' '}
      <button type="button" className="btn plain sm" onClick={() => onFill(DEMO_VAULT.master, DEMO_VAULT.code)}>
        Preencher
      </button>
    </p>
  );
}

/** Seção de Ajustes da demo: sair e recomeçar do zero. */
export function DemoSettingsBody() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="form">
      <p className="secondary">
        Os dados desta demonstração ficam no IndexedDB deste navegador. Recomeçar apaga o que você mudou e volta aos dados de exemplo.
      </p>
      <div className="spread">
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await restartDemo();
          }}
        >
          <RotateCcw size={16} /> Recomeçar com os dados de exemplo
        </button>
        <button type="button" className="btn destructive" onClick={leaveDemo}>
          Sair
        </button>
      </div>
    </div>
  );
}
