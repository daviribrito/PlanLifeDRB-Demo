/**
 * Substituto de `node:crypto` na demonstração (só no navegador). Cobre o que a API usa: UUID, bytes
 * aleatórios, hashes/HMAC síncronos e, para o Cofre, AES-256-GCM e scrypt (implementações @noble).
 */
import { Buffer } from './buffer';
import { gcm } from '@noble/ciphers/aes';
import { hmac } from '@noble/hashes/hmac';
import { scryptAsync } from '@noble/hashes/scrypt';
import { sha1 } from '@noble/hashes/legacy';
import { sha256, sha512 } from '@noble/hashes/sha2';

type Enc = 'hex' | 'base64' | 'base64url' | undefined;
type Data = string | Uint8Array;

const HASHES = { sha1, sha256, sha512 } as const;
type Alg = keyof typeof HASHES;

function pick(alg: string) {
  const h = HASHES[alg.toLowerCase().replace('-', '') as Alg];
  if (!h) throw new Error(`Hash indisponível na demonstração: ${alg}`);
  return h;
}

const bytes = (d: Data, enc?: string) => (typeof d === 'string' ? Buffer.from(d, (enc as BufferEncoding) ?? 'utf8') : d);

function out(digest: Uint8Array, enc: Enc) {
  const b = Buffer.from(digest);
  return enc ? b.toString(enc) : b;
}

export function createHash(alg: string) {
  const h = pick(alg).create();
  const api = {
    update(d: Data, enc?: string) {
      h.update(bytes(d, enc));
      return api;
    },
    digest(enc?: Enc) {
      return out(h.digest(), enc) as never;
    },
  };
  return api;
}

export function createHmac(alg: string, key: Data) {
  const h = hmac.create(pick(alg), bytes(key));
  const api = {
    update(d: Data, enc?: string) {
      h.update(bytes(d, enc));
      return api;
    },
    digest(enc?: Enc) {
      return out(h.digest(), enc) as never;
    },
  };
  return api;
}

export function randomBytes(n: number) {
  const b = Buffer.alloc(n);
  globalThis.crypto.getRandomValues(b);
  return b;
}

export const randomUUID = () => globalThis.crypto.randomUUID();

export function randomInt(min: number, max?: number) {
  if (max === undefined) [min, max] = [0, min];
  const range = max - min;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x1_0000_0000 / range) * range;
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0]! >= limit);
  return min + (buf[0]! % range);
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) throw new RangeError('Tamanhos diferentes');
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

function assertGcm(alg: string) {
  if (alg !== 'aes-256-gcm') throw new Error(`Cifra indisponível na demonstração: ${alg}`);
}

type Buf = ReturnType<typeof Buffer.from>;

const concat = (parts: Uint8Array[]) => Buffer.concat(parts.map((p) => Buffer.from(p)));

/** AES-256-GCM no formato da API do Node: junta os pedaços e cifra no `final()` (os textos são pequenos). */
export function createCipheriv(alg: string, key: Uint8Array, iv: Uint8Array) {
  assertGcm(alg);
  const chunks: Uint8Array[] = [];
  let aad: Uint8Array | undefined;
  let tag: Buf | undefined;
  return {
    setAAD(a: Uint8Array) {
      aad = a;
    },
    update(d: Data, enc?: string) {
      chunks.push(bytes(d, enc));
      return Buffer.alloc(0);
    },
    final() {
      const sealed = gcm(key, iv, aad).encrypt(concat(chunks));
      tag = Buffer.from(sealed.subarray(sealed.length - 16));
      return Buffer.from(sealed.subarray(0, sealed.length - 16));
    },
    getAuthTag() {
      if (!tag) throw new Error('getAuthTag antes de final()');
      return tag;
    },
  };
}

export function createDecipheriv(alg: string, key: Uint8Array, iv: Uint8Array) {
  assertGcm(alg);
  const chunks: Uint8Array[] = [];
  let aad: Uint8Array | undefined;
  let tag: Uint8Array | undefined;
  return {
    setAAD(a: Uint8Array) {
      aad = a;
    },
    setAuthTag(t: Uint8Array) {
      tag = t;
    },
    update(d: Data, enc?: string) {
      chunks.push(bytes(d, enc));
      return Buffer.alloc(0);
    },
    final() {
      if (!tag) throw new Error('Falta a etiqueta de autenticação');
      // Lança se a chave ou a etiqueta não conferem, como o Node.
      return Buffer.from(gcm(key, iv, aad).decrypt(concat([...chunks, tag])));
    },
  };
}

/** scrypt com callback, como o do Node. */
export function scrypt(
  secret: Data,
  salt: Data,
  keyLen: number,
  opts: { N: number; r: number; p: number },
  cb: (err: Error | null, key: Buf) => void,
) {
  scryptAsync(bytes(secret), bytes(salt), { N: opts.N, r: opts.r, p: opts.p, dkLen: keyLen }).then(
    (k) => cb(null, Buffer.from(k)),
    (e: Error) => cb(e, Buffer.alloc(0)),
  );
}

export const createSecretKey = () => {
  throw new Error('Chave secreta não existe na demonstração.');
};

export default { createHash, createHmac, randomBytes, randomUUID, randomInt, timingSafeEqual, createCipheriv, createDecipheriv, scrypt, createSecretKey };
