// Currículos ficam no armazenamento privado e só saem por aqui, com login.
import { del, get, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { alterar, json, ler, mesmaOrigem, pedido, sessao } from './_comum.js';
import { VAZIO } from './processos.js';
const MAX = 4e6, TIPOS = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const tipoDe = b => b.subarray(0, 5).toString('latin1') === '%PDF-' ? 'pdf' : b.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && b.includes('word/') ? 'docx' : null;
export async function POST(req) {
  if (!mesmaOrigem(req)) return json({}, 403);
  if (!await sessao(req)) return json({ erro: 'Entre para continuar.' }, 401);
  if (+(req.headers.get('content-length') ?? 0) > MAX) return json({ erro: 'O arquivo passa de 4 MB.' }, 413);
  const b = Buffer.from(await req.arrayBuffer()), tipo = tipoDe(b);
  if (b.length > MAX) return json({ erro: 'O arquivo passa de 4 MB.' }, 413);
  if (!tipo) return json({ erro: 'Envie um PDF ou DOCX.' }, 415);
  const nome = (new URL(req.url).searchParams.get('nome') ?? '').replace(/[\x00-\x1f]/g, '').trim().slice(0, 80);
  if (!nome) return json({ erro: 'Dê um nome para esta versão.' }, 400);
  if (((await ler('processos.json'))?.curriculos ?? []).filter(x => !x.apagado).length >= 40) return json({ erro: 'Limite de 40 currículos.' }, 400);
  const id = randomUUID(), arquivo = `curriculos/${id}.${tipo}`;
  await put(arquivo, b, { access: 'private', contentType: TIPOS[tipo], allowOverwrite: false });
  try { await alterar('processos.json', VAZIO, s => { (s.curriculos ??= []).push({ id, nome, tipo, tamanho: b.length, em: new Date().toISOString() }); }); }
  catch (e) { await del(arquivo).catch(() => {}); throw e; }
  return json({ id });
}
export async function GET(req) {
  if (!await sessao(req)) return json({ erro: 'Entre para continuar.' }, 401);
  const c = (await ler('processos.json'))?.curriculos?.find(x => x.id === new URL(req.url).searchParams.get('id') && !x.apagado);
  const r = c && await get(`curriculos/${c.id}.${c.tipo}`, { access: 'private' });
  if (!r) return json({ erro: 'Currículo não encontrado.' }, 404);
  return new Response(r.stream, { headers: { 'Content-Type': TIPOS[c.tipo], 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(c.nome.replace(/[\\/:*?"<>|]/g, '-'))}.${c.tipo}`, 'Cache-Control': 'no-store' } });
}
// Apaga o arquivo; o nome continua nas candidaturas antigas para as métricas não perderem sentido.
export async function DELETE(req) {
  const { erro, c } = await pedido(req); if (erro) return erro;
  const x = (await ler('processos.json'))?.curriculos?.find(k => k.id === c?.id && !k.apagado);
  if (!x) return json({ erro: 'Currículo não encontrado.' }, 404);
  await del(`curriculos/${x.id}.${x.tipo}`);
  await alterar('processos.json', VAZIO, s => { const usado = s.candidaturas.some(k => k.curriculo === x.id); s.curriculos = usado ? s.curriculos.map(k => k.id === x.id ? { ...k, apagado: true } : k) : s.curriculos.filter(k => k.id !== x.id); });
  return json({ ok: true });
}
