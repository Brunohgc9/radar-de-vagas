import { get, put } from '@vercel/blob';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { generateVAPIDKeys } from 'web-push';
import { HASH_DO_CODIGO } from './_dono.js';
const derivar = promisify(scrypt);
const DIAS = 180;

export const json = (corpo, status = 200, headers = {}) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const abrir = b => JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8'));   // aceita os arquivos antigos, sem compactação
async function lerComVersao(nome) {
  const r = await get(nome, { access: 'private', useCache: false });
  return r ? { dado: abrir(Buffer.from(await new Response(r.stream).arrayBuffer())), etag: r.blob.etag } : null;
}
export const ler = async nome => (await lerComVersao(nome))?.dado ?? null;
export const gravar = (nome, dado, opcoes = { allowOverwrite: true }) => put(nome, gzipSync(JSON.stringify(dado)), { access: 'private', contentType: 'application/gzip', ...opcoes });
// Lê, altera e grava sem perder o que outro aparelho gravou no meio do caminho.
export async function alterar(nome, vazio, mudar) {
  for (let i = 0; ; i++) {
    const v = await lerComVersao(nome), dado = v?.dado ?? structuredClone(vazio), r = await mudar(dado);
    try { await gravar(nome, dado, v ? { ifMatch: v.etag } : { allowOverwrite: false }); return r ?? dado; }
    catch (e) { if (i === 3) throw e; await new Promise(s => setTimeout(s, 150 * (i + 1))); }
  }
}

const igual = (a, b) => { const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest(); return timingSafeEqual(x, y); };
const hashSenha = async (senha, sal) => (await derivar(String(senha).normalize('NFKC'), Buffer.from(sal, 'hex'), 32, { N: 32768, r: 8, p: 1, maxmem: 64 << 20 })).toString('hex');

// Só quem tem o código de ativação define (ou redefine) a senha. O repositório guarda apenas o hash do código.
export async function definirSenha(codigo, senha) {
  if (!igual(createHash('sha256').update(String(codigo).trim()).digest('hex'), HASH_DO_CODIGO)) return null;
  const antigo = await ler('dono.json'), sal = randomBytes(16).toString('hex');
  const dono = { sal, senha: await hashSenha(senha, sal), segredo: randomBytes(32).toString('hex'), vapid: antigo?.vapid ?? generateVAPIDKeys() };
  await gravar('dono.json', dono);   // segredo novo derruba as sessões antigas
  return dono;
}
export async function conferirSenha(senha) {
  const dono = await ler('dono.json');
  if (!dono) return null;
  return igual(await hashSenha(senha, dono.sal), dono.senha) ? dono : null;
}
const assinar = (exp, segredo) => createHmac('sha256', segredo).update('sessao:' + exp).digest('hex');
export const cookie = dono => { const exp = Date.now() + DIAS * 864e5; return `__Host-radar=${exp}.${assinar(exp, dono.segredo)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DIAS * 86400}`; };
export const cookieVazio = '__Host-radar=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
export async function sessao(req) {
  const m = (req.headers.get('cookie') ?? '').match(/(?:^|;\s*)__Host-radar=(\d{13})\.([0-9a-f]{64})(?:;|$)/);
  if (!m || +m[1] < Date.now()) return null;
  const dono = await ler('dono.json');
  return dono && igual(m[2], assinar(m[1], dono.segredo)) ? dono : null;
}
export const mesmaOrigem = req => { const o = req.headers.get('origin'); return !!o && o === new URL(req.url).origin; };
export async function corpo(req, max = 5000) { const t = await req.text(); if (t.length > max) throw new Error('grande demais'); return JSON.parse(t); }

export async function pedido(req, max) {
  if (!mesmaOrigem(req)) return { erro: json({}, 403) };
  if (!await sessao(req)) return { erro: json({ erro: 'Entre para continuar.' }, 401) };
  try { return { c: await corpo(req, max) }; } catch { return { erro: json({ erro: 'Pedido inválido.' }, 400) }; }
}
