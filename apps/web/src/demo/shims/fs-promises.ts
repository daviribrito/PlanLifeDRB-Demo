/**
 * Substituto de `node:fs/promises` na demonstração: a página "Código por tela" lê o código-fonte do
 * repositório. Aqui os arquivos vêm embutidos no build (import.meta.glob), carregados sob demanda.
 */
const FILES = import.meta.glob(['../../../../../apps/web/src/**/*.{ts,tsx,css}', '../../../../../apps/api/src/**/*.ts'], {
  query: '?raw',
  import: 'default',
});

const PREFIX = '../../../../../';

export async function readFile(path: string | URL): Promise<string> {
  const p = String(path).replace(/\\/g, '/');
  const key = Object.keys(FILES).find((k) => p.endsWith('/' + k.slice(PREFIX.length)) || p === k.slice(PREFIX.length));
  if (!key) throw Object.assign(new Error(`Arquivo indisponível na demonstração: ${p}`), { code: 'ENOENT' });
  return (await FILES[key]!()) as string;
}

export const readdir = async () => [];
export default { readFile, readdir };
