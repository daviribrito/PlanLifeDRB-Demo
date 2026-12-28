// GitHub Pages não conhece as rotas do app (/rotina, /habitos...): devolve o 404.html para endereços
// desconhecidos. Uma cópia do index.html como 404.html faz o app abrir em qualquer rota.
import { copyFileSync } from 'node:fs';
copyFileSync(new URL('../dist/index.html', import.meta.url), new URL('../dist/404.html', import.meta.url));
console.log('dist/404.html criado (rotas do app no GitHub Pages)');
