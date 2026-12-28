/**
 * Substituto de `node:async_hooks` na demonstração. O navegador não tem contexto assíncrono, então
 * guardamos a transação atual numa variável. Funciona porque a demo atende uma requisição por vez
 * (fila em demo/server.ts) e o PGlite executa uma transação por vez.
 */
export class AsyncLocalStorage<T> {
  private store: T | undefined;

  getStore(): T | undefined {
    return this.store;
  }

  run<R>(store: T, fn: () => R): R {
    const prev = this.store;
    this.store = store;
    try {
      const r = fn();
      if (r instanceof Promise) {
        return r.finally(() => {
          this.store = prev;
        }) as R;
      }
      this.store = prev;
      return r;
    } catch (err) {
      this.store = prev;
      throw err;
    }
  }
}

export default { AsyncLocalStorage };
