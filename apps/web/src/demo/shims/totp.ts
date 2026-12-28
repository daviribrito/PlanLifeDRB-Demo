/**
 * TOTP da demonstração: o mesmo módulo da API (apps/api/src/lib/totp.ts), mas `verifyTotp` também aceita
 * o código fixo de demonstração (constants.ts), para o visitante abrir o Cofre sem app autenticador.
 * O passo devolvido cresce a cada uso, então a proteção contra reaproveitar o código continua valendo.
 */
import { verifyTotp as realVerify } from '../../../../api/src/lib/totp.ts';
import { DEMO_VAULT } from '../constants';

export * from '../../../../api/src/lib/totp.ts';

let last = 0;

export function verifyTotp(secretB32: string, code: string, nowMs: number, window = 1, period = 30): number | null {
  if (code === DEMO_VAULT.code) {
    last = Math.max(last + 1, Math.floor(nowMs / 1000));
    return last;
  }
  return realVerify(secretB32, code, nowMs, window, period);
}
