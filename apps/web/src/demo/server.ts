/**
 * Demonstração: a API inteira roda dentro do navegador, sem servidor, banco na nuvem ou login real.
 *
 * - Mesmo código: as rotas e os serviços de apps/api (rotina, hábitos, finanças, avisos, início) são
 *   os do servidor de verdade. Um mini-roteador no lugar do Fastify registra as mesmas rotas e atende
 *   o `fetch` das páginas para /api/... aqui mesmo.
 * - Banco: o mesmo Postgres, via PGlite (WebAssembly), guardado no IndexedDB do navegador do visitante,
 *   com as migrations reais de supabase/migrations. Começa com dados de exemplo fictícios (demo/seed.ts).
 * - Cofre ligado com acesso de demonstração (palavra mestre e código 2FA fixos, em demo/constants.ts) e
 *   senhas inventadas; a cifra (AES-256-GCM) e o scrypt rodam no navegador (shims/crypto.ts).
 * - Desligado na demo: assistente de IA e voz, chaves de API, OAuth e MCP.
 */
import { Buffer } from './shims/buffer';
import { ZodError } from 'zod';
import type { AppConfig } from '../../../api/src/config';
import type { AppContext } from '../../../api/src/context';
import { PGliteDatabase } from '../../../api/src/db/pglite';
import type { JwtClaims } from '../../../api/src/db/types';
import { AppError, featureDisabled, validationError } from '../../../api/src/lib/errors';
import { resolveFlags } from '../../../api/src/lib/flags';
import { privateAuthRoutes } from '../../../api/src/modules/auth/auth.routes';
import { DevDocsService } from '../../../api/src/modules/devdocs/devdocs.service';
import { devdocsRoutes } from '../../../api/src/modules/devdocs/devdocs.routes';
import { financeRoutes } from '../../../api/src/modules/finance/finance.routes';
import { habitsRoutes } from '../../../api/src/modules/habits/habits.routes';
import { notificationsRoutes } from '../../../api/src/modules/notifications/notifications.routes';
import { routineRoutes } from '../../../api/src/modules/routine/routine.routes';
import { vaultRoutes } from '../../../api/src/modules/vault/vault.routes';
import { DEMO_VAULT } from './constants';
import { type Release, versionRoutes } from '../../../api/src/modules/system/release';
import { createServices, type Services } from '../../../api/src/services';
import { seedDemo } from './seed';

// No navegador não há Buffer: o código da API usa este (com base64url). Nos testes (Node) é trocado pelo mesmo, de propósito.
(globalThis as { Buffer?: unknown }).Buffer = Buffer;

/** Nome do banco no IndexedDB. Mudou o formato dos dados de exemplo? Suba a versão. */
const DB_NAME = 'planlifedrb-demo-v2';
export const DEMO_EMAIL = 'visitante@demo.planlife';
export const DEMO_USER_ID = '00000000-0000-4000-8000-00000000d3e0';

const SQL_FILES = import.meta.glob(['../../../../supabase/tests/supabase-emulation.sql', '../../../../supabase/migrations/*.sql'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// ---------------------------------------------------------------- mini-roteador no lugar do Fastify

type Handler = (req: DemoRequest, reply: DemoReply) => unknown;
type Hook = (req: DemoRequest, reply: DemoReply) => unknown;

interface Route {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
  hooks: Hook[];
}

interface DemoRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  query: Record<string, string>;
  params: Record<string, string>;
  body: unknown;
  user: { id: string; email: string; name: string; timezone: string; homeLayout: string | null };
  jwtClaims: JwtClaims;
  apiKey: null;
  ip: string;
  protocol: string;
  log: { info(): void; warn(): void; error(...a: unknown[]): void; debug(): void };
}

class DemoReply {
  statusCode = 200;
  payload: unknown = undefined;
  sent = false;
  readonly headers: Record<string, string> = {};
  code(n: number) {
    this.statusCode = n;
    return this;
  }
  status(n: number) {
    return this.code(n);
  }
  header(k: string, v: string) {
    this.headers[k.toLowerCase()] = v;
    return this;
  }
  send(payload?: unknown) {
    this.payload = payload;
    this.sent = true;
    return this;
  }
}

class Scope {
  constructor(
    private readonly routes: Route[],
    private readonly prefix: string,
    private readonly hooks: Hook[] = [],
  ) {}

  private add(method: string, path: string, a: unknown, b?: unknown) {
    const handler = (typeof a === 'function' ? a : b) as Handler;
    const opts = (typeof a === 'function' ? {} : a) as { preHandler?: Hook | Hook[] };
    const extra = opts.preHandler ? ([] as Hook[]).concat(opts.preHandler) : [];
    const full = (this.prefix + (path === '/' ? '' : path)).replace(/\/+$/, '') || '/';
    const keys: string[] = [];
    const pattern = new RegExp(
      '^' +
        full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:([A-Za-z0-9_]+)/g, (_m, k: string) => {
          keys.push(k);
          return '([^/]+)';
        }) +
        '$',
    );
    // Os hooks do escopo valem também para rotas registradas antes deles (lidos na hora da chamada).
    const hooks = this.hooks;
    this.routes.push({ method, pattern, keys, handler, get hooks() { return [...hooks, ...extra]; } } as Route);
  }

  get(p: string, a: unknown, b?: unknown) {
    this.add('GET', p, a, b);
  }
  post(p: string, a: unknown, b?: unknown) {
    this.add('POST', p, a, b);
  }
  put(p: string, a: unknown, b?: unknown) {
    this.add('PUT', p, a, b);
  }
  patch(p: string, a: unknown, b?: unknown) {
    this.add('PATCH', p, a, b);
  }
  delete(p: string, a: unknown, b?: unknown) {
    this.add('DELETE', p, a, b);
  }
  addHook(name: string, fn: Hook) {
    if (name === 'preHandler' || name === 'onRequest') this.hooks.push(fn);
  }
  addContentTypeParser() {}
  decorateRequest() {}
  async register(plugin: (scope: Scope, opts: Record<string, unknown>) => unknown, opts: { prefix?: string } & Record<string, unknown> = {}) {
    const child = new Scope(this.routes, this.prefix + (opts.prefix ?? ''), [...this.hooks]);
    await plugin(child, opts);
  }
}

// ---------------------------------------------------------------- boot

interface Backend {
  routes: Route[];
  services: Services;
  user: DemoRequest['user'];
  claims: JwtClaims;
}

let booting: Promise<Backend> | null = null;

function demoConfig(): AppConfig {
  return {
    port: 0,
    host: 'navegador',
    dbPath: ':memory:',
    databaseUrl: '',
    dbSchema: 'planlifedrb',
    appSecret: 'demo-sem-segredo',
    corsOrigin: false,
    supabaseUrl: '',
    supabaseAnonKey: '',
    supabaseJwtSecret: '',
    vaultSessionMinutes: 10,
    vaultMaxAttempts: 5,
    vaultLockMinutes: 15,
    notificationIntervalSeconds: 60,
    startScheduler: false,
    logLevel: 'silent',
    // Assistente de IA desligado (precisa de chave e servidor); o resto como em produção.
    featureFlags: 'assistente_ia=off,inicio_layout_personalizavel=on,notificacoes_sob_demanda=on',
    rateLimitIpPerMin: 0,
    rateLimitUserPerMin: 0,
    rateLimitAiPerMin: 0,
    publicUrl: '',
  };
}

async function migrate(db: PGliteDatabase) {
  const files = Object.keys(SQL_FILES);
  const emulation = files.find((f) => f.endsWith('supabase-emulation.sql'))!;
  await db.exec(SQL_FILES[emulation]!);
  for (const f of files.filter((x) => x.includes('/migrations/')).sort()) await db.exec(SQL_FILES[f]!);
}

/** Contexto da API sobre um banco: os mesmos serviços do servidor. */
function makeServices(db: PGliteDatabase, config: AppConfig) {
  const ctx: AppContext = { config, adb: db, clock: { now: () => new Date() }, fetch: globalThis.fetch.bind(globalThis) };
  // Sem Supabase Auth: a "senha de login" da demo é fixa (só o reset do Cofre a pede).
  const services = createServices(ctx, { loginPasswordVerifier: { verify: async (_u, _e, password) => password === DEMO_VAULT.login } });
  return { ctx, services };
}

/**
 * Abre o banco da demo. Na primeira visita, as migrations e os dados de exemplo rodam num banco em memória
 * (rápido) e o resultado vai de uma vez para o IndexedDB; gravar centenas de transações direto no IndexedDB
 * levaria minutos. Nos testes (Node, sem IndexedDB), fica tudo em memória.
 */
async function openDatabase(config: AppConfig): Promise<PGliteDatabase> {
  const browser = typeof indexedDB !== 'undefined';
  if (browser) {
    const stored = new PGliteDatabase('planlifedrb', `idb://${DB_NAME}`, { relaxedDurability: true });
    // Só vale um banco com os dados de exemplo completos (a marca é gravada no fim do seed).
    const done = await stored.get<{ t: string | null }>(`SELECT to_regclass('public.demo_seed')::text AS t`);
    if (done?.t) return stored;
    await stored.close();
    await resetDemo();
  }
  const mem = new PGliteDatabase('planlifedrb');
  await migrate(mem);
  await seedDemo(mem, makeServices(mem, config).services, DEMO_USER_ID, DEMO_EMAIL);
  await mem.exec(`CREATE TABLE public.demo_seed (feito_em timestamptz NOT NULL DEFAULT now()); INSERT INTO public.demo_seed DEFAULT VALUES;`);
  if (!browser) return mem;
  const dump = await mem.raw.dumpDataDir('none');
  await mem.close();
  return new PGliteDatabase('planlifedrb', `idb://${DB_NAME}`, { loadDataDir: dump, relaxedDurability: true });
}

async function boot(): Promise<Backend> {
  const config = demoConfig();
  const db = await openDatabase(config);
  const { ctx, services } = makeServices(db, config);
  const claims: JwtClaims = { sub: DEMO_USER_ID, email: DEMO_EMAIL, app_metadata: { allowed_apps: ['planlifedrb'] } };

  const profile = await services.auth.getProfile(DEMO_USER_ID, DEMO_EMAIL);
  const user = { id: DEMO_USER_ID, email: DEMO_EMAIL, name: profile.name, timezone: profile.timezone, homeLayout: profile.homeLayout };

  const resolved = resolveFlags(config.featureFlags, 'producao');
  const release: Release = {
    info: { version: __APP_VERSION__, build: __APP_BUILD__, channel: __APP_CHANNEL__ as Release['info']['channel'], builtAt: __APP_BUILT_AT__ },
    flags: Object.freeze(resolved.flags),
  };

  const routes: Route[] = [];
  const api = new Scope(routes, '/api');
  const reg = (plugin: unknown, opts: Record<string, unknown>) => api.register(plugin as never, opts);
  await reg(privateAuthRoutes, { prefix: '/auth', services });
  await reg(routineRoutes, { prefix: '/routine', services });
  await reg(habitsRoutes, { prefix: '/habits', services });
  await reg(financeRoutes, { prefix: '/finance', services });
  await reg(notificationsRoutes, { prefix: '/notifications', services });
  await reg(vaultRoutes, { prefix: '/vault', services });
  await reg(versionRoutes, { release });
  await reg(devdocsRoutes, { prefix: '/devdocs', ctx, devdocs: new DevDocsService('/repo') });
  api.get('/dashboard', async (req: DemoRequest) => services.dashboard.overview(req.user.id));
  api.get('/dashboard/week-progress', async (req: DemoRequest) => services.dashboard.weeklyProgress(req.user.id));
  api.post('/auth/logout', async (_req: DemoRequest, reply: DemoReply) => reply.code(204).send());
  return { routes, services, user, claims };
}

export function backend(): Promise<Backend> {
  booting ??= boot().catch((err) => {
    booting = null;
    throw err;
  });
  return booting;
}

/** Apaga o banco da demonstração (volta aos dados de exemplo na próxima carga). */
export async function resetDemo(): Promise<void> {
  await new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase(`/pglite/${DB_NAME}`);
    r.onsuccess = r.onerror = r.onblocked = () => resolve();
  });
}

// ---------------------------------------------------------------- atendimento

const DISABLED = /^\/api\/(ai|integrations|mcp)(\/|$)/;

/** Uma requisição por vez: o contexto de transação da demo é global (shims/async-hooks.ts). */
let queue: Promise<unknown> = Promise.resolve();

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  if (status === 204 || body === undefined) return new Response(null, { status: status === 200 ? 204 : status, headers });
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function errorResponse(error: unknown): Response {
  if (error instanceof ZodError) error = validationError(error);
  if (error instanceof AppError) {
    return json(error.statusCode, { error: { code: error.code, message: error.message, details: error.details } });
  }
  console.error('[demo] erro na API do navegador', error);
  return json(500, { error: { code: 'INTERNAL', message: 'Erro interno da demonstração' } });
}

async function handle(method: string, rawUrl: string, body: unknown, headers: Record<string, string>): Promise<Response> {
  const url = new URL(rawUrl, 'http://demo.local');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (DISABLED.test(path)) {
    const e = featureDisabled();
    return json(404, { error: { code: e.code, message: 'Desligado na demonstração' } });
  }
  const b = await backend();
  const route = b.routes.find((r) => r.method === method && r.pattern.test(path));
  if (!route) return json(404, { error: { code: 'NOT_FOUND', message: 'Rota não encontrada' } });
  const m = route.pattern.exec(path)!;
  const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(m[i + 1]!)]));
  const quiet = () => undefined;
  const req: DemoRequest = {
    method,
    url: url.pathname + url.search,
    headers,
    query: Object.fromEntries(url.searchParams),
    params,
    body,
    user: b.user,
    jwtClaims: b.claims,
    apiKey: null,
    ip: '127.0.0.1',
    protocol: 'https',
    log: { info: quiet, warn: quiet, debug: quiet, error: (...a: unknown[]) => console.error('[demo]', ...a) },
  };
  const reply = new DemoReply();
  try {
    for (const hook of route.hooks) {
      await hook(req, reply);
      if (reply.sent) break;
    }
    const result = reply.sent ? reply.payload : await route.handler(req, reply);
    const payload = reply.sent ? reply.payload : result;
    // O perfil pode mudar (nome, fuso, layout do Início): mantém o req.user das próximas chamadas em dia.
    if (path === '/api/auth/me' && method === 'PATCH' && payload && typeof payload === 'object') {
      const p = payload as { name: string; timezone: string; homeLayout: string | null };
      b.user = { ...b.user, name: p.name, timezone: p.timezone, homeLayout: p.homeLayout };
    }
    return json(reply.statusCode, payload, reply.headers);
  } catch (err) {
    return errorResponse(err);
  }
}

/** Atende uma chamada do cliente (api/client.ts) como se fosse a API HTTP. */
export function demoFetch(method: string, url: string, body: unknown, headers: Record<string, string>): Promise<Response> {
  const run = queue.then(() => handle(method, url, body, headers));
  queue = run.catch(() => undefined);
  return run;
}
