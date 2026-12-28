/**
 * Acesso de demonstração ao Cofre: palavra mestre e código 2FA fixos, mostrados na tela de entrada e no Cofre.
 * Só existem no build `--mode demo`; não protegem nada real (as senhas guardadas são inventadas).
 */
export const DEMO_VAULT = {
  master: 'cofre-demo-2026',
  code: '123456',
  /** "Senha de login" da demo: só serve para o reset do Cofre (Esqueci a palavra mestre). */
  login: 'demo',
} as const;
