import { describe, expect, it } from 'vitest';
import { demoFetch } from './server';

const call = async (method: string, path: string, body?: unknown) => {
  const res = await demoFetch(method, `/api${path}`, body, {});
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
};

describe('demonstração no navegador', () => {
  it('sobe o banco, cria os dados de exemplo e atende as telas principais', async () => {
    const me = await call('GET', '/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.name).toBe('Visitante');
    expect(me.body.permissions).toContain('docs_codigo');

    const version = await call('GET', '/version');
    expect(version.status).toBe(200);
    expect(version.body.flags.assistente_ia).toBe(false);

    const dash = await call('GET', '/dashboard');
    expect(dash.status).toBe(200);

    const habits = await call('GET', '/habits');
    expect(habits.status).toBe(200);
    expect(habits.body.length).toBe(6);

    const weekly = await call('GET', '/habits/weekly?weeks=8');
    expect(weekly.status).toBe(200);

    const summary = await call('GET', '/finance/summary');
    expect(summary.status).toBe(200);

    const tx = await call('GET', '/finance/transactions');
    expect(tx.status).toBe(200);
    expect(tx.body.length).toBeGreaterThan(50);

    const plans = await call('GET', '/routine/plans');
    expect(plans.status).toBe(200);
    expect(plans.body.length).toBe(1);

    const week = await call('GET', '/routine/week');
    expect(week.status).toBe(200);

    const notes = await call('GET', '/notifications');
    expect(notes.status).toBe(200);

    const screens = await call('GET', '/devdocs/screens');
    expect(screens.status).toBe(200);
  });

  it('grava, valida e responde erros como a API', async () => {
    const created = await call('POST', '/routine/events', { title: 'Teste da demo', date: '2027-01-10', startTime: '10:00', endTime: '11:00' });
    expect(created.status).toBe(201);
    const got = await call('GET', `/routine/events/${created.body.id}`);
    expect(got.body.title).toBe('Teste da demo');

    const invalid = await call('POST', '/routine/events', { title: '' , date: 'x' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    const del = await call('DELETE', `/routine/events/${created.body.id}`);
    expect(del.status).toBe(204);

    const profile = await call('PATCH', '/auth/me', { name: 'Outra pessoa' });
    expect(profile.status).toBe(200);
    expect(profile.body.name).toBe('Outra pessoa');
  });

  it('abre o Cofre com o acesso de demonstração e mostra as senhas inventadas', async () => {
    const status = await call('GET', '/vault/status');
    expect(status.status).toBe(200);
    expect(status.body.configured).toBe(true);
    expect(status.body.unlocked).toBe(false);

    const wrong = await demoFetch('POST', '/api/vault/unlock', { masterPassword: 'errada-errada', totpCode: '123456' }, {});
    expect(wrong.status).toBeGreaterThanOrEqual(400);

    const opened = await call('POST', '/vault/unlock', { masterPassword: 'cofre-demo-2026', totpCode: '123456' });
    expect(opened.status).toBe(200);
    const token = opened.body.vaultToken as string;
    const res = await demoFetch('GET', '/api/vault/entries', undefined, { 'x-vault-token': token });
    const entries = JSON.parse(await res.text());
    expect(entries.length).toBe(8);
    expect(entries.every((e: { url: string | null }) => !e.url || e.url.includes('.example.com'))).toBe(true);
    const reveal = await demoFetch('POST', `/api/vault/entries/${entries[0].id}/reveal`, undefined, { 'x-vault-token': token });
    expect(reveal.status).toBe(200);

    // O mesmo código fixo abre de novo (o passo do 2FA continua crescendo).
    await call('POST', '/vault/lock');
    const again = await call('POST', '/vault/unlock', { masterPassword: 'cofre-demo-2026', totpCode: '123456' });
    expect(again.status).toBe(200);
  });

  it('deixa desligado o que depende de servidor ou chave', async () => {
    for (const path of ['/ai/chat', '/integrations/api-keys']) {
      const r = await call('GET', path);
      expect(r.status).toBe(404);
      expect(r.body.error.code).toBe('FEATURE_DISABLED');
    }
  });
});
