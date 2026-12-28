/**
 * Dados de exemplo da demonstração. Tudo fictício: uma pessoa inventada, com rotina, hábitos,
 * finanças e um plano de estudos, gerados a partir de hoje para a demo sempre parecer "em uso".
 * Grava pelos mesmos serviços da API (mesmas validações), exceto o usuário e o horário dos check-ins.
 */
import type { PGliteDatabase } from '../../../api/src/db/pglite';
import { addDays } from '../../../api/src/lib/dates';
import type { Services } from '../../../api/src/services';
import { DEMO_VAULT } from './constants';

/** Aleatório com semente: a demo fica igual em toda carga. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Hoje (YYYY-MM-DD) no fuso de São Paulo. */
function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

const weekday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
const month = (d: string) => d.slice(0, 7);
function monthsBack(d: string, n: number) {
  const [y, m] = d.split('-').map(Number) as [number, number];
  const t = new Date(Date.UTC(y, m - 1 - n, 1));
  return t.toISOString().slice(0, 7);
}

/** Senhas inventadas do Cofre: serviços fictícios em domínios reservados para exemplo (example.com). */
const VAULT_ENTRIES: { title: string; username: string; url: string; category: string; password?: string; daysOld: number; notes?: string }[] = [
  { title: 'Banco Horizonte (fictício)', username: 'visitante.demo', url: 'https://banco-horizonte.example.com', category: 'Finanças', daysOld: 120 },
  { title: 'Corretora Aurora (fictícia)', username: 'visitante.demo', url: 'https://corretora-aurora.example.com', category: 'Finanças', daysOld: 30 },
  { title: 'E-mail pessoal de exemplo', username: 'visitante@demo.planlife', url: 'https://mail.example.com', category: 'E-mail', daysOld: 82 },
  { title: 'Streaming Lumen (fictício)', username: 'visitante@demo.planlife', url: 'https://lumen-play.example.com', category: 'Assinaturas', password: 'filmes123', daysOld: 200, notes: 'Senha fraca de propósito, para mostrar o medidor de força.' },
  { title: 'Loja Vértice (fictícia)', username: 'visitante.demo', url: 'https://loja-vertice.example.com', category: 'Compras', daysOld: 15 },
  { title: 'Wi-Fi de casa (exemplo)', username: 'Rede-Demo-5G', url: '', category: 'Casa', daysOld: 300 },
  { title: 'Repositório de código (exemplo)', username: 'visitante-dev', url: 'https://git.example.com', category: 'Trabalho', daysOld: 45 },
  { title: 'Curso online Atlas (fictício)', username: 'visitante@demo.planlife', url: 'https://cursos-atlas.example.com', category: 'Estudos', daysOld: 5 },
];

export async function seedDemo(db: PGliteDatabase, s: Services, userId: string, email: string) {
  const rand = rng(20261228);
  const hoje = today();

  // ------------------------------------------------------------ pessoa (fictícia)
  await db.asService(async (sdb) => {
    await sdb.run(`INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)`, [
      userId,
      email,
      JSON.stringify({ origin_app: 'planlifedrb', nome: 'Visitante', termos_aceitos: true, versao_termos: '2026-11-28' }),
    ]);
    await sdb.run(`UPDATE planlifedrb.perfis SET fuso_horario = 'America/Sao_Paulo' WHERE user_id = $1`, [userId]);
    // Na demo a página "Código por tela" fica aberta: é uma vitrine do código.
    await sdb.run(`INSERT INTO planlifedrb.permissoes (user_id, permissao) VALUES ($1, 'docs_codigo')`, [userId]);
  });

  // ------------------------------------------------------------ rotina fixa
  const inicio = addDays(hoje, -63);
  await s.routine.createEvent(userId, {
    title: 'Trabalho',
    kind: 'event',
    category: 'Trabalho',
    color: '#64748b',
    date: inicio,
    startTime: '09:00',
    endTime: '18:00',
    recurrence: { freq: 'weekly', byWeekday: [1, 2, 3, 4, 5] },
  });
  await s.routine.createEvent(userId, {
    title: 'Reunião de planejamento do time',
    kind: 'event',
    category: 'Trabalho',
    date: inicio,
    startTime: '10:00',
    endTime: '10:30',
    recurrence: { freq: 'weekly', byWeekday: [1] },
    important: true,
    reminderMinutes: 15,
  });
  await s.routine.createEvent(userId, {
    title: 'Revisar a semana e planejar a próxima',
    kind: 'task',
    category: 'Organização',
    date: inicio,
    startTime: '19:00',
    endTime: '19:30',
    recurrence: { freq: 'weekly', byWeekday: [0] },
  });
  await s.routine.createEvent(userId, {
    title: 'Pagar contas do mês',
    kind: 'reminder',
    category: 'Finanças',
    date: `${month(hoje)}-05`,
    recurrence: { freq: 'monthly' },
    important: true,
  });
  await s.routine.createEvent(userId, {
    title: 'Consulta no dentista',
    kind: 'event',
    category: 'Saúde',
    date: addDays(hoje, 3),
    startTime: '08:00',
    endTime: '08:45',
    reminderMinutes: 60,
  });
  await s.routine.createEvent(userId, {
    title: 'Entregar o projeto do curso',
    kind: 'task',
    category: 'Estudos',
    date: addDays(hoje, 9),
    important: true,
  });

  // ------------------------------------------------------------ plano de estudos
  await s.routine.createStudyPlan(userId, {
    title: 'Fundamentos de back-end',
    description: 'Plano de exemplo: um tópico por sessão, com revisão a cada 4 sessões.',
    startDate: addDays(hoje, -14),
    duration: { value: 8, unit: 'weeks' },
    weekdays: [1, 2, 3, 4],
    startTime: '07:00',
    endTime: '08:00',
    reviewEvery: 4,
    color: '#8b5cf6',
    topics: [
      { title: 'HTTP: métodos, status e cabeçalhos', sessions: 2 },
      { title: 'APIs REST com Node e Fastify', sessions: 3 },
      { title: 'Validação de dados com Zod', sessions: 2 },
      { title: 'SQL: consultas, joins e índices', sessions: 4 },
      { title: 'Postgres: transações e RLS', sessions: 3 },
      { title: 'Testes automatizados com Vitest', sessions: 3 },
      { title: 'Autenticação com JWT', sessions: 2 },
      { title: 'Deploy e variáveis de ambiente', sessions: 2 },
    ],
  });

  // Conclui a maior parte das sessões passadas da rotina e do plano.
  const passado = await s.routine.range(userId, { from: inicio, to: addDays(hoje, -1) });
  for (const o of passado as { eventId: string; date: string; completed?: boolean; kind?: string }[]) {
    if (o.completed || o.kind === 'habit') continue;
    if (rand() < 0.82) await s.routine.setCompleted(userId, o.eventId, o.date, true);
  }

  // ------------------------------------------------------------ hábitos
  const habitStart = addDays(hoje, -70);
  const habits = [
    { input: { templateKey: 'english', startDate: habitStart, schedule: { startTime: '07:30', endTime: '08:00', reminderMinutes: 10 } }, rate: 0.78, hour: 7 },
    { input: { templateKey: 'gym', startDate: habitStart, schedule: { startTime: '06:30', endTime: '07:30' } }, rate: 0.7, hour: 6 },
    { input: { templateKey: 'reading', startDate: habitStart }, rate: 0.62, hour: 22 },
    { input: { templateKey: 'water', startDate: habitStart }, rate: 0.85, hour: 18 },
    { input: { templateKey: 'walk', startDate: habitStart, weekdays: [2, 4, 6] }, rate: 0.66, hour: 19 },
    { input: { templateKey: 'finance-review', startDate: habitStart }, rate: 0.9, hour: 20 },
  ];
  for (const h of habits) {
    const created = await s.habits.create(userId, h.input);
    const scheduled: number[] | null =
      created.frequencyType === 'weekdays' ? (created.weekdays ?? null) : created.frequencyType === 'times_per_week' ? [2, 4, 6] : null;
    for (let d = habitStart; d <= hoje; d = addDays(d, 1)) {
      if (scheduled && !scheduled.includes(weekday(d))) continue;
      // Hoje fica em aberto para o visitante marcar.
      if (d === hoje) continue;
      // As últimas semanas um pouco melhores que as primeiras: dá uma curva de evolução.
      const age = (Date.parse(hoje) - Date.parse(d)) / 86_400_000;
      if (rand() < h.rate + (age < 21 ? 0.08 : 0)) await s.habits.checkin(userId, created.id, d, {});
    }
    // Horário do check-in (mapa de horários): perto do horário típico do hábito, em São Paulo.
    await db.asService((sdb) =>
      sdb.run(
        `UPDATE planlifedrb.habit_checkins
            SET created_at = ((date + make_time($2, (abs(hashtext(date::text)) % 50)::int, 0)) AT TIME ZONE 'America/Sao_Paulo')
          WHERE habit_id = $1`,
        [created.id, h.hour],
      ),
    );
  }

  // ------------------------------------------------------------ finanças
  const corrente = await s.finance.createAccount(userId, { name: 'Conta corrente', type: 'checking', initialBalanceCents: 285_000 });
  await s.finance.createAccount(userId, { name: 'Reserva de emergência', type: 'reserve', initialBalanceCents: 1_240_000 });
  await s.finance.createAccount(userId, { name: 'Tesouro Selic', type: 'investment', initialBalanceCents: 860_000 });
  const contaId = (corrente as { id: string }).id;

  const fixas = [
    { day: 5, category: 'Moradia', description: 'Aluguel', cents: 165_000 },
    { day: 8, category: 'Assinaturas', description: 'Internet', cents: 11_990 },
    { day: 10, category: 'Assinaturas', description: 'Streaming', cents: 3_990 },
    { day: 12, category: 'Moradia', description: 'Conta de luz', cents: 18_000 },
    { day: 15, category: 'Educação', description: 'Curso online', cents: 9_900 },
  ];
  const variaveis = [
    { category: 'Alimentação', description: 'Mercado', min: 9_000, max: 32_000, perMonth: 5 },
    { category: 'Alimentação', description: 'Restaurante', min: 3_500, max: 9_000, perMonth: 4 },
    { category: 'Transporte', description: 'Transporte por app', min: 1_800, max: 4_500, perMonth: 6 },
    { category: 'Lazer', description: 'Cinema e passeios', min: 4_000, max: 15_000, perMonth: 2 },
    { category: 'Saúde', description: 'Farmácia', min: 2_500, max: 9_000, perMonth: 1 },
    { category: 'Compras', description: 'Compras diversas', min: 5_000, max: 25_000, perMonth: 1 },
  ];
  for (let back = 5; back >= 0; back--) {
    const mes = monthsBack(hoje, back);
    const ultimo = back === 0 ? Number(hoje.slice(8, 10)) : 28;
    const dia = (n: number) => `${mes}-${String(Math.min(n, ultimo)).padStart(2, '0')}`;
    await s.finance.createTransaction(userId, { type: 'income', amountCents: 620_000, category: 'Salário', description: 'Salário', date: dia(5), accountId: contaId });
    if (back % 2 === 1) {
      await s.finance.createTransaction(userId, {
        type: 'income',
        amountCents: 90_000 + Math.round(rand() * 120_000),
        category: 'Freelance',
        description: 'Site para cliente',
        date: dia(18),
        accountId: contaId,
      });
    }
    for (const f of fixas) {
      if (back === 0 && f.day > ultimo) continue;
      await s.finance.createTransaction(userId, { type: 'expense', amountCents: f.cents, category: f.category, description: f.description, date: dia(f.day), accountId: contaId });
    }
    for (const v of variaveis) {
      const vezes = back === 0 ? Math.max(1, Math.round((v.perMonth * ultimo) / 28)) : v.perMonth;
      for (let i = 0; i < vezes; i++) {
        await s.finance.createTransaction(userId, {
          type: 'expense',
          amountCents: Math.round(v.min + rand() * (v.max - v.min)),
          category: v.category,
          description: v.description,
          date: dia(1 + Math.floor(rand() * ultimo)),
          accountId: contaId,
        });
      }
    }
  }

  // Orçamento do mês atual
  for (const [category, limitCents] of [
    ['Alimentação', 110_000],
    ['Transporte', 30_000],
    ['Lazer', 25_000],
    ['Compras', 20_000],
  ] as const) {
    await s.finance.upsertBudget(userId, { month: month(hoje), category, limitCents });
  }

  // Metas com aportes mensais
  const metas = [
    { name: 'Reserva de emergência (6 meses)', kind: 'emergency_reserve', targetCents: 1_800_000, initialCents: 900_000, monthly: 60_000 },
    { name: 'Notebook novo para programar', kind: 'purchase', targetCents: 750_000, initialCents: 150_000, monthly: 50_000, deadline: addDays(hoje, 240) },
    { name: 'Viagem de férias', kind: 'travel', targetCents: 500_000, initialCents: 0, monthly: 40_000, deadline: addDays(hoje, 300) },
  ];
  for (const m of metas) {
    const goal = (await s.finance.createGoal(userId, {
      name: m.name,
      kind: m.kind,
      targetCents: m.targetCents,
      initialCents: m.initialCents,
      deadline: m.deadline ?? null,
    })) as { id: string };
    for (let back = 4; back >= 0; back--) {
      const d = `${monthsBack(hoje, back)}-07`;
      if (d > hoje) continue;
      await s.finance.addContribution(userId, goal.id, { amountCents: m.monthly, date: d, note: 'Aporte do mês' });
    }
  }

  // ------------------------------------------------------------ cofre (acesso de demonstração)
  await s.vault.setup(userId, { masterPassword: DEMO_VAULT.master });
  const opened = (await s.vault.confirmSetup(userId, { masterPassword: DEMO_VAULT.master, code: DEMO_VAULT.code })) as { vaultToken: string };
  for (const e of VAULT_ENTRIES) {
    const created = (await s.vault.createEntry(userId, opened.vaultToken, {
      title: e.title,
      username: e.username,
      url: e.url || null,
      category: e.category,
      notes: e.notes ?? null,
      ...(e.password ? { password: e.password } : { generate: { length: 20, uppercase: true, lowercase: true, digits: true, symbols: true } }),
    })) as { id: string };
    // Idade da senha: algumas vencidas e outras perto de vencer (rodízio de 90 dias).
    await db.asService((sdb) =>
      sdb.run(`UPDATE planlifedrb.vault_entries SET password_changed_at = now() - make_interval(days => $2), created_at = now() - make_interval(days => $2) WHERE id = $1`, [
        created.id,
        e.daysOld,
      ]),
    );
  }
  await s.vault.lock(userId);
}
