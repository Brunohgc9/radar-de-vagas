import { json, ler, sessao } from './_comum.js';
export async function GET(req) {
  const [dono, b] = await Promise.all([sessao(req), ler('vagas.json')]);
  if (!dono) return json({ erro: 'Entre para continuar.' }, 401);
  const chave = new URL(req.url).searchParams.get('detalhe');
  if (chave) return json({ detalhe: (Object.hasOwn(b?.detalhes ?? {}, chave) && b.detalhes[chave]) || null });
  return json({ chavePush: dono.vapid.publicKey, geradoEm: b?.geradoEm ?? null, manuais: b?.manuais ?? {}, fontes: b?.fontes ?? {}, vagas: Object.entries(b?.vagas ?? {}).map(([k, v]) => ({ chave: k, ...v, tecnologias: b.detalhes?.[k]?.tecnologias ?? [] })) });
}
