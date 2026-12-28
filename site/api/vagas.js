import { json, ler, sessao } from './_comum.js';
export async function GET(req) {
  const dono = await sessao(req);
  if (!dono) return json({ erro: 'Entre para continuar.' }, 401);
  const b = await ler('vagas.json');
  return json({ chavePush: dono.vapid.publicKey, geradoEm: b?.geradoEm ?? null, manuais: b?.manuais ?? {}, fontes: b?.fontes ?? {}, vagas: Object.entries(b?.vagas ?? {}).map(([chave, v]) => ({ chave, ...v })) });
}
