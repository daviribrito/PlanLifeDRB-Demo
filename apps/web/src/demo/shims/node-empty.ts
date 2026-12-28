/** Módulos do Node que o código do servidor importa mas a demonstração no navegador não usa. */
const off = (name: string) => () => {
  throw new Error(`${name} não existe na demonstração (roda no navegador).`);
};
export const existsSync = () => false;
export const readFileSync = off('readFileSync');
export const writeFileSync = off('writeFileSync');
export const mkdirSync = () => undefined;
export const readdir = off('readdir');
export const resolve = (...p: string[]) => p.join('/');
export const dirname = (p: string) => String(p).replace(/\/[^/]*$/, '');
export const join = (...p: string[]) => p.filter(Boolean).join('/').replace(/\/+/g, '/');
export const sep = '/';
export const fileURLToPath = (u: string | URL) => String(u).replace(/^file:\/\//, '');
export class DatabaseSync {
  constructor() {
    throw new Error('node:sqlite não existe na demonstração.');
  }
}
export default { existsSync, readFileSync, writeFileSync, mkdirSync, resolve, dirname, join, sep, fileURLToPath };
