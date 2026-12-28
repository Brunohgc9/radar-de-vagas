// Candidaturas, etapas, descartes e progresso no guia. Tudo num arquivo privado, só do dono.
import { randomUUID } from 'node:crypto';
import { alterar, json, ler, pedido, sessao } from './_comum.js';
export const VAZIO = { candidaturas: [], curriculos: [], descartadas: {}, guia: {}, simulados: [] };
const TIPOS = ['aplicada', 'teste', 'conversa', 'tecnica', 'final', 'oferta', 'aceita', 'reprovada', 'desisti', 'nota'];
const FIM = ['aceita', 'reprovada', 'desisti'], ORIGENS = ['radar', 'indicacao', 'recrutador', 'site', 'outro'];
class Recusa extends Error {}
const exige = (x, m) => { if (!x) throw new Recusa(m); return x; };
const txt = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '';
const data = x => { const d = new Date(x); return typeof x === 'string' && !isNaN(d) && d.getTime() < Date.now() + 864e5 && d.getFullYear() > 2015 ? d.toISOString() : null; };
const achar = (s, id) => exige(s.candidaturas.find(c => c.id === id), 'Candidatura não encontrada.');
const evento = c => { exige(TIPOS.includes(c.tipo), 'Etapa inválida.'); return { id: randomUUID(), tipo: c.tipo, em: exige(data(c.em ?? new Date().toISOString()), 'Data inválida.'), nota: txt(c.nota, 2000) }; };
const curriculo = (s, id) => { if (!id) return null; exige(s.curriculos.some(x => x.id === id), 'Currículo não encontrado.'); return id; };

const ACOES = {
  aplicar(s, c, vagas) {
    const chave = txt(c.chave, 200) || null, v = chave && Object.hasOwn(vagas?.vagas ?? {}, chave) ? vagas.vagas[chave] : null;
    exige(!chave || !s.candidaturas.some(x => x.chave === chave), 'Você já marcou esta vaga.');
    exige(s.candidaturas.length < 3000, 'Limite de candidaturas atingido.');
    const empresa = v?.empresa ?? txt(c.empresa, 80), titulo = v?.titulo ?? txt(c.titulo, 200), url = v?.url ?? txt(c.url, 600);
    exige(empresa && titulo, 'Informe a empresa e a vaga.'); exige(!url || /^https?:\/\//.test(url), 'O link precisa começar com https://');
    s.candidaturas.push({ id: randomUUID(), chave, empresa, titulo, url, local: v?.local ?? txt(c.local, 120), nivel: v?.nivel ?? txt(c.nivel, 30), fde: !!v?.fde, publicada: v?.publicada ?? null, vistaEm: v && !v.base ? v.vistaEm : null,
      origem: ORIGENS.includes(c.origem) ? c.origem : v ? 'radar' : 'outro', curriculo: curriculo(s, c.curriculo), detalhe: vagas?.detalhes?.[chave] ?? null, eventos: [evento({ tipo: 'aplicada', em: c.em, nota: c.nota })] });
    if (chave) delete s.descartadas[chave];
  },
  etapa(s, c) {
    const x = achar(s, c.id), e = evento(c); exige(e.tipo !== 'aplicada', 'Etapa inválida.'); exige(x.eventos.length < 60, 'Muitas etapas nesta candidatura.');
    if (e.tipo !== 'nota') exige(!x.eventos.some(k => FIM.includes(k.tipo)), 'Este processo já terminou. Desfaça a última etapa para mudar.');
    exige(e.em.slice(0, 10) >= x.eventos[0].em.slice(0, 10), 'A data não pode ser antes da candidatura.');
    x.eventos.push(e); if (e.tipo === 'reprovada') x.motivo = txt(c.motivo, 60);
  },
  apagarEtapa(s, c) { const x = achar(s, c.id), i = x.eventos.findIndex(e => e.id === c.evento); exige(i > 0, 'Etapa não encontrada.'); if (x.eventos[i].tipo === 'reprovada') delete x.motivo; x.eventos.splice(i, 1); },
  editar(s, c) { const x = achar(s, c.id); if ('curriculo' in c) x.curriculo = curriculo(s, c.curriculo); if (ORIGENS.includes(c.origem)) x.origem = c.origem; if (c.em) { const d = exige(data(c.em), 'Data inválida.'); exige(x.eventos.every((e, i) => !i || e.em.slice(0, 10) >= d.slice(0, 10)), 'Há etapas antes dessa data.'); x.eventos[0].em = d; } },
  apagar(s, c) { achar(s, c.id); s.candidaturas = s.candidaturas.filter(x => x.id !== c.id); },
  descartar(s, c) { const k = exige(txt(c.chave, 200), 'Vaga inválida.'); if (c.desfazer) delete s.descartadas[k]; else s.descartadas[k] = new Date().toISOString(); },
  guia(s, c) { const k = exige(txt(c.item, 40), 'Item inválido.'); if (c.feito) s.guia[k] = new Date().toISOString(); else delete s.guia[k]; },
  simulado(s, c) { if (c.apagar) s.simulados = s.simulados.filter(x => x.id !== c.apagar); else { exige(s.simulados.length < 1000, 'Limite atingido.'); s.simulados.push({ id: randomUUID(), em: exige(data(c.em ?? new Date().toISOString()), 'Data inválida.'), nota: txt(c.nota, 500) }); } }
};
const visivel = s => ({ ...VAZIO, ...s, candidaturas: s.candidaturas.map(({ detalhe, ...c }) => ({ ...c, temDetalhe: !!detalhe })) });
export async function GET(req) {
  if (!await sessao(req)) return json({ erro: 'Entre para continuar.' }, 401);
  const s = { ...VAZIO, ...await ler('processos.json') }, id = new URL(req.url).searchParams.get('detalhe');
  return json(id ? { detalhe: s.candidaturas.find(c => c.id === id)?.detalhe ?? null } : visivel(s));
}
export async function POST(req) {
  const { erro, c } = await pedido(req, 60000); if (erro) return erro;
  const lista = Array.isArray(c?.lote) ? c.lote.slice(0, 300) : [c];
  if (!lista.length || lista.some(x => !Object.hasOwn(ACOES, x?.acao ?? ''))) return json({ erro: 'Pedido inválido.' }, 400);
  const vagas = lista.some(x => x.acao === 'aplicar' && x.chave) ? await ler('vagas.json') : null;
  try {
    return json(visivel(await alterar('processos.json', VAZIO, s => { for (const k in VAZIO) s[k] ??= structuredClone(VAZIO[k]); for (const x of lista) try { ACOES[x.acao](s, x, vagas); } catch (e) { if (!c.lote || !(e instanceof Recusa)) throw e; } })));
  } catch (e) { if (e instanceof Recusa) return json({ erro: e.message }, 400); console.error(e); return json({ erro: 'Não deu para salvar. Tente de novo.' }, 500); }
}
