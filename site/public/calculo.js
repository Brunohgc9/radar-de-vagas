// Contas das métricas. Sem tela aqui, para dar para testar.
export const ETAPAS = [['aplicada', 'Candidatura'], ['teste', 'Teste online'], ['conversa', 'Conversa com recrutador'], ['tecnica', 'Entrevista técnica'], ['final', 'Entrevistas finais'], ['oferta', 'Oferta']];
export const NOMES = { ...Object.fromEntries(ETAPAS), aceita: 'Oferta aceita', reprovada: 'Não passei', desisti: 'Desisti', nota: 'Anotação' };
export const ORIGENS = { radar: 'Pelo radar', indicacao: 'Indicação', recrutador: 'Recrutador me chamou', site: 'Achei por fora', outro: 'Outra' };
export const FIM = ['aceita', 'reprovada', 'desisti'];
const DIA = 864e5, ordem = Object.fromEntries(ETAPAS.map(([k], i) => [k, i])); ordem.aceita = 5;
export const mediana = L => { if (!L.length) return null; const s = [...L].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function resumir(c, agora = Date.now()) {
  const ev = c.eventos.filter(e => e.tipo !== 'nota').map((e, i) => ({ ...e, i })).sort((a, b) => a.em.slice(0, 10).localeCompare(b.em.slice(0, 10)) || a.i - b.i);
  const fim = ev.find(e => FIM.includes(e.tipo)), alcance = Math.max(...ev.map(e => ordem[e.tipo] ?? 0)), aplicou = +new Date(ev[0].em), ultimo = ev.at(-1), parado = Math.floor((agora - new Date(ultimo.em)) / DIA);
  const resposta = ev.find(e => e.tipo !== 'aplicada' && e.tipo !== 'desisti'), pub = c.publicada ?? c.vistaEm;
  const situacao = fim ? { aceita: 'aprovado', reprovada: 'reprovado', desisti: 'desisti' }[fim.tipo] : alcance === 5 ? 'oferta' : alcance === 0 && parado >= 30 ? 'sem resposta' : 'andamento';
  return { ...c, ev, fim, alcance, etapa: ETAPAS[alcance][0], aplicou, ultimo, parado, situacao, avancou: alcance >= 1, dias: resposta ? Math.max(0, (new Date(resposta.em) - aplicou) / DIA) : null, demora: pub ? Math.max(0, (aplicou - new Date(pub)) / DIA) : null };
}
export const faixa = d => d == null ? 'Data desconhecida' : d <= 1 ? 'Até 1 dia' : d <= 3 ? '2 a 3 dias' : d <= 7 ? '4 a 7 dias' : 'Mais de 7 dias';

export function calcular(estado, agora = Date.now()) {
  const L = estado.candidaturas.map(c => resumir(c, agora)), n = L.length, av = L.filter(c => c.avancou);
  const funil = ETAPAS.map(([k, nome], i) => ({ k, nome, n: L.filter(c => c.alcance >= i).length }));
  const seg = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
  const semanas = Array.from({ length: 12 }, (_, i) => { const ini = seg(agora); ini.setDate(ini.getDate() - 7 * (11 - i)); const f = new Date(ini); f.setDate(f.getDate() + 7); return { ini, n: L.filter(c => c.aplicou >= +ini && c.aplicou < +f).length }; });
  const cvs = Object.fromEntries(estado.curriculos.map(c => [c.id, c.nome]));
  const por = { curriculo: c => cvs[c.curriculo] ?? 'Sem currículo anexado', origem: c => ORIGENS[c.origem] ?? 'Outra', velocidade: c => faixa(c.demora), nivel: c => c.fde ? 'Forward deployed' : c.nivel || 'não informado', empresa: c => c.empresa };
  const grupos = Object.fromEntries(Object.entries(por).map(([g, f]) => { const m = new Map(); for (const c of L) { const k = f(c), x = m.get(k) ?? { nome: k, n: 0, avancou: 0 }; x.n++; if (c.avancou) x.avancou++; m.set(k, x); } return [g, [...m.values()].sort((a, b) => b.n - a.n)]; }));
  const reprovadas = L.filter(c => c.situacao === 'reprovado');
  const paradas = ETAPAS.slice(0, 5).map(([k, nome], i) => ({ k, nome: i ? nome : 'Triagem do currículo', n: reprovadas.filter(c => c.alcance === i).length }));
  const google = L.filter(c => c.empresa === 'Google' && agora - c.aplicou < 30 * DIA).length;
  return { L, n, funil, semanas, grupos, paradas, google, avancaram: av.length, andamento: L.filter(c => ['andamento', 'oferta'].includes(c.situacao)).length, ofertas: L.filter(c => c.alcance >= 5).length, resposta: mediana(L.map(c => c.dias).filter(d => d != null)), demora: mediana(L.map(c => c.demora).filter(d => d != null)), simulados: estado.simulados.length };
}

// Leitura dos números. Só fala quando há dados suficientes para dizer algo.
export function leitura(m) {
  const o = [], taxa = m.n ? m.avancaram / m.n : 0, pior = [...m.paradas.slice(1)].sort((a, b) => b.n - a.n)[0];
  if (m.n < 10) o.push(['Ainda é cedo para concluir algo', `Você tem ${m.n} candidatura${m.n === 1 ? '' : 's'} registrada${m.n === 1 ? '' : 's'}. Com menos de 10, qualquer porcentagem engana. Siga registrando.`]);
  if (m.n >= 30 && taxa < .05) o.push(['O gargalo parece ser a triagem', 'Poucas candidaturas passaram da análise do currículo. Antes de aumentar o volume, mude o currículo ou o tipo de vaga e compare as versões abaixo.']);
  if (pior.n >= 3) o.push([`Você para mais em: ${pior.nome.toLowerCase()}`, `Foram ${pior.n} processos encerrados aí. ${{ teste: 'Treine problemas com tempo contado e no mesmo formato do teste.', conversa: 'Ensaie em voz alta por que essa empresa, por que essa vaga e seus dois melhores projetos.', tecnica: 'Faça entrevistas simuladas com outra pessoa, falando o raciocínio em voz alta.', final: 'Revise as histórias comportamentais e peça retorno ao recrutador.' }[pior.k]}`]);
  if (m.demora != null && m.demora > 3 && m.n >= 5) o.push(['Dá para aplicar mais rápido', `Metade das suas candidaturas saiu mais de ${Math.floor(m.demora)} dias depois da publicação. Ligue os avisos e deixe o currículo pronto.`]);
  if (m.n >= 10 && !m.grupos.origem.some(g => g.nome === 'Indicação')) o.push(['Nenhuma candidatura por indicação', 'Escolha uma ou duas empresas e procure alguém que trabalhe lá antes de aplicar.']);
  if (m.simulados < 5 && m.L.some(c => c.situacao === 'andamento' && c.alcance >= 1)) o.push(['Você tem processo andando e poucos simulados', `${m.simulados ? `Você registrou ${m.simulados}` : 'Nenhum registrado'} até agora. Chegar a cinco antes da entrevista técnica é uma boa meta.`]);
  return o;
}
