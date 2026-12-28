/**
 * Buffer do navegador para a demonstração: o pacote `buffer` (o mesmo que os bundlers usam) mais a
 * codificação `base64url`, que o Cofre usa e o pacote não conhece. `buffer/` com barra força o pacote do npm
 * em vez do módulo nativo do Node, para os testes exercitarem o mesmo código do navegador.
 */
import { Buffer as Base } from 'buffer/';

const toUrl = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl = (u: string) => {
  const b64 = u.replace(/-/g, '+').replace(/_/g, '/');
  return b64 + '='.repeat((4 - (b64.length % 4)) % 4);
};

type Proto = { toString(this: Base, enc?: string, start?: number, end?: number): string };
const proto = Base.prototype as unknown as Proto;
const toString = proto.toString;
if (!(proto as { __b64url?: boolean }).__b64url) {
  proto.toString = function (this: Base, enc?: string, start?: number, end?: number) {
    if (enc === 'base64url') return toUrl(toString.call(this, 'base64', start, end));
    return toString.call(this, enc, start, end);
  };
  (proto as { __b64url?: boolean }).__b64url = true;
  const from = Base.from.bind(Base) as (...a: unknown[]) => Base;
  (Base as unknown as { from: unknown }).from = (value: unknown, enc?: unknown, len?: unknown) =>
    typeof value === 'string' && enc === 'base64url' ? from(fromUrl(value), 'base64') : from(value, enc, len);
  const isEncoding = Base.isEncoding.bind(Base);
  Base.isEncoding = (enc: string) => enc === 'base64url' || isEncoding(enc);
}

export const Buffer = Base;
export default { Buffer };
