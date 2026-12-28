import { corpo, gravar, json, ler, mesmaOrigem, sessao } from './_comum.js';
import { avisar, endpointOk } from './_push.js';
async function abrir(req) {
  if (!mesmaOrigem(req)) return { erro: json({}, 403) };
  if (!await sessao(req)) return { erro: json({ erro: 'Entre para continuar.' }, 401) };
  try { return { c: await corpo(req) }; } catch { return { erro: json({ erro: 'Pedido inválido.' }, 400) }; }
}
export async function POST(req) {
  const { erro, c } = await abrir(req); if (erro) return erro;
  if (c?.teste) return json(await avisar([{ titulo: 'Radar de vagas', texto: 'As notificações estão funcionando.', url: '/' }]));
  if (!endpointOk(c?.endpoint) || typeof c?.keys?.p256dh !== 'string' || typeof c?.keys?.auth !== 'string') return json({ erro: 'Aparelho inválido.' }, 400);
  const empresas = Array.isArray(c.empresas) ? c.empresas.filter(x => typeof x === 'string' && x.length <= 60).slice(0, 200) : [];
  const lista = (await ler('inscricoes.json') ?? []).filter(s => s.endpoint !== c.endpoint);
  lista.push({ endpoint: c.endpoint, keys: { p256dh: c.keys.p256dh, auth: c.keys.auth }, empresas });
  await gravar('inscricoes.json', lista.slice(-10));
  return json({ ok: true });
}
export async function DELETE(req) {
  const { erro, c } = await abrir(req); if (erro) return erro;
  await gravar('inscricoes.json', (await ler('inscricoes.json') ?? []).filter(s => s.endpoint !== c?.endpoint));
  return json({ ok: true });
}
