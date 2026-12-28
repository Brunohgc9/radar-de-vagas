import { $, S, agir, botao, campo, dia, el, emIso, entrada, abrir, fechar, plural, tentar, hoje } from './nucleo.js';
import { ETAPAS, NOMES, calcular, leitura } from './calculo.js';
import { abrirProcesso } from './processos.js';
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '0%', num = x => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const com = (e, d) => { e.dataset.dica = d; e.tabIndex = 0; e.setAttribute('role', 'img'); e.setAttribute('aria-label', d); return e; };
const tabela = (cab, linhas) => el('details', 'dobra', el('summary', '', 'Ver em tabela'), el('div', 'rolar', el('table', '', el('thead', '', el('tr', '', ...cab.map(x => el('th', '', x)))), el('tbody', '', ...linhas.map(l => el('tr', '', ...l.map(x => el('td', '', String(x)))))))));
const cartao = (titulo, sub, ...c) => el('section', 'cartao', el('h2', '', titulo), sub && el('p', 'suave', sub), ...c);
function barras(L, max) { return el('div', 'barras', ...L.map(x => { const b = el('div', 'barra'), t = el('div', 'trilho', b, el('span', 'valor', x.rotulo)); b.style.width = max && x.v ? Math.max(1.5, 82 * x.v / max) + '%' : '0'; return com(el('div', 'item', el('span', 'nome', x.nome), t), x.dica); })); }
let grupo = 'curriculo';
const GR = { curriculo: 'Currículo', velocidade: 'Rapidez para aplicar', origem: 'Origem', nivel: 'Nível', empresa: 'Empresa' };

function colunas(semanas) {
  const max = Math.max(4, ...semanas.map(s => s.n)), pico = semanas.reduce((a, s, i) => s.n > semanas[a].n ? i : a, 0);
  return el('div', 'colunas', ...semanas.map((s, i) => { const b = el('div', 'coluna'); b.style.height = 100 * s.n / max + '%'; const r = s.n && (i === pico || i === 11) ? el('span', 'valor', String(s.n)) : null;
    return com(el('div', 'faixa', el('div', 'area', r, b), el('span', 'eixo', i % 3 === 2 ? dia(s.ini) : '')), `Semana de ${dia(s.ini)}: ${plural(s.n, 'candidatura', 'candidaturas')}`); }));
}
function linhaDoTempo(L) {
  const M = [...L].sort((a, b) => b.aplicou - a.aplicou), V = M.slice(0, 25), agora = Date.now(), ini = Math.min(...V.map(c => c.aplicou), agora - 14 * 864e5) - 864e5, x = t => 100 * (Math.min(+new Date(t), agora) - ini) / (agora - ini);
  const eixo = el('div', 'lt-eixo', ...[0, .5, 1].map((p, i) => el('span', 'p' + i, i === 2 ? 'hoje' : dia(ini + p * (agora - ini)))));
  const leg = el('p', 'legenda', el('span', '', el('i', 'ponto'), 'etapa'), el('span', '', el('i', 'ponto bom', '✓'), 'oferta'), el('span', '', el('i', 'ponto ruim', '✕'), 'não passei'));
  return [leg, el('div', 'lt', ...V.map(c => {
    const pista = el('div', 'lt-pista'), t = el('div', 'lt-traco'), a = x(c.aplicou), f = c.fim ? x(c.fim.em) : 100; t.style.left = a + '%'; t.style.width = Math.max(0, f - a) + '%'; pista.append(t);
    for (const e of c.ev) { const bom = ['oferta', 'aceita'].includes(e.tipo), ruim = e.tipo === 'reprovada', p = el('i', 'ponto' + (bom ? ' bom' : ruim ? ' ruim' : ''), bom ? '✓' : ruim ? '✕' : ''); p.style.left = x(e.em) + '%'; pista.append(com(p, `${c.empresa}: ${NOMES[e.tipo]}, ${dia(e.em)}`)); }
    return el('div', 'lt-linha', botao(c.empresa, 'lt-nome', () => abrirProcesso(c.id), `Abrir ${c.titulo}, ${c.empresa}`), pista); }), eixo), M.length > 25 && el('p', 'suave', `Mostrando as 25 mais recentes de ${M.length}.`),
    tabela(['Empresa', 'Vaga', 'Aplicou', 'Chegou em', 'Última novidade'], M.map(c => [c.empresa, c.titulo, dia(c.aplicou), NOMES[c.etapa], `${NOMES[c.ultimo.tipo]}, ${dia(c.ultimo.em)}`]))];
}
export function desenharMetricas() {
  const m = calcular(S.P), alvo = $('metricas-corpo');
  const sim = el('section', 'cartao', el('h2', '', 'Entrevistas simuladas'), el('p', 'suave', `${plural(m.simulados, 'registrada', 'registradas')}. Cinco antes da primeira entrevista técnica é uma boa meta.`), el('div', 'acoes', botao('Registrar simulado', '', () => {
    const q = entrada('date', hoje(), { max: hoje(), required: true }), n = entrada('area', '', { rows: 4, maxLength: 500 }), b = el('button', 'principal', 'Salvar simulado'), f = el('form', 'grupo', campo('Quando', q), campo('O que melhorar (opcional)', n), b); f.onsubmit = e => { e.preventDefault(); tentar(b, async () => { await agir({ acao: 'simulado', em: emIso(q.value), nota: n.value }); fechar(); }); }; abrir('Registrar simulado', f); })),
    S.P.simulados.length ? el('ul', 'topicos', ...S.P.simulados.slice(-5).reverse().map(s => el('li', '', dia(s.em) + (s.nota ? ': ' + s.nota : ''), ' ', botao('Apagar', 'texto', b => tentar(b.target, () => agir({ acao: 'simulado', apagar: s.id })), 'Apagar simulado de ' + dia(s.em))))) : null);
  if (!m.n) return alvo.replaceChildren(el('p', 'vazio', 'Os gráficos aparecem quando você registrar a primeira candidatura.'), sim);
  const dado = (v, r, s) => el('div', 'dado', el('span', 'numero', v), el('span', '', r), el('small', '', s));
  const sel = el('div', 'segmentos', ...Object.entries(GR).map(([k, t]) => { const b = botao(t, '', () => { grupo = k; desenharMetricas(); [...alvo.querySelectorAll('.segmentos button')].find(x => x.textContent === t)?.focus(); }); b.setAttribute('aria-pressed', k === grupo); return b; }));
  const G = m.grupos[grupo], topo = G.slice(0, 10), mf = m.n;
  const ps = m.paradas.filter(p => p.n), L = leitura(m);
  alvo.replaceChildren(...[
    el('div', 'dados', dado(String(m.n), 'candidaturas', `${m.andamento} em aberto`), dado(pct(m.avancaram, m.n), 'passaram da triagem', `${m.avancaram} de ${m.n}`), dado(String(m.ofertas), m.ofertas === 1 ? 'oferta' : 'ofertas', `de ${m.n} candidaturas`), dado(m.resposta == null ? 'sem dados' : num(m.resposta) + ' d', 'até a primeira resposta', 'mediana'), dado(m.demora == null ? 'sem dados' : m.demora < 1 ? num(m.demora * 24) + ' h' : num(m.demora) + ' d', 'entre publicar e aplicar', 'mediana')),
    L.length ? el('section', 'cartao destaque', el('h2', '', 'O que seus números dizem'), ...L.map(([t, d]) => el('div', 'achado', el('h3', '', t), el('p', '', d)))) : null,
    cartao('Até onde você chegou', 'Quantas candidaturas chegaram em cada etapa ou passaram dela.', barras(m.funil.map((f, i) => ({ nome: f.nome, v: f.n, rotulo: String(f.n), dica: `${f.nome}: ${f.n}, ${pct(f.n, mf)} do total${i ? ` e ${pct(f.n, m.funil[i - 1].n)} da etapa anterior` : ''}` })), mf), tabela(['Etapa', 'Chegaram', 'Do total', 'Da etapa anterior'], m.funil.map((f, i) => [f.nome, f.n, pct(f.n, mf), i ? pct(f.n, m.funil[i - 1].n) : '']))),
    cartao('Linha do tempo', 'Cada linha é um processo. Toque no nome para abrir.', ...linhaDoTempo(m.L).filter(Boolean)),
    cartao('Candidaturas por semana', 'Últimas 12 semanas.', colunas(m.semanas), tabela(['Semana de', 'Candidaturas'], m.semanas.map(s => [dia(s.ini), s.n]))),
    cartao('O que funciona melhor', 'Quantas passaram da triagem em cada grupo. Abaixo de 10 candidaturas por grupo, leia como pista, não como prova.', sel, barras(topo.map(g => ({ nome: g.nome, v: g.avancou / g.n, rotulo: pct(g.avancou, g.n), dica: `${g.nome}: ${g.avancou} de ${g.n} passaram da triagem` })), 1), tabela([GR[grupo], 'Candidaturas', 'Passaram da triagem', 'Taxa'], G.map(g => [g.nome, g.n, g.avancou, pct(g.avancou, g.n)]))),
    cartao('Onde os processos param', 'Só os marcados como “Não passei”.', ps.length ? barras(m.paradas.map(p => ({ nome: p.nome, v: p.n, rotulo: String(p.n), dica: `${p.nome}: ${plural(p.n, 'processo', 'processos')}` })), Math.max(...ps.map(p => p.n))) : el('p', 'suave', 'Nenhum processo encerrado assim até agora.'), ps.length ? tabela(['Etapa', 'Processos'], m.paradas.map(p => [p.nome, p.n])) : null),
    sim].filter(Boolean));
}
// Dica ao passar o mouse, tocar ou focar.
const dica = $('dica-grafico');
const mostrarDica = e => { const a = e.target.closest?.('[data-dica]'); if (!a) { dica.hidden = true; return; } dica.textContent = a.dataset.dica; dica.hidden = false; const r = a.getBoundingClientRect(), w = dica.offsetWidth; dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; dica.style.top = Math.max(8, r.top - dica.offsetHeight - 8) + 'px'; };
for (const t of ['pointerover', 'focusin', 'pointerdown']) document.addEventListener(t, mostrarDica);
document.addEventListener('focusout', () => { dica.hidden = true; }); addEventListener('scroll', () => { dica.hidden = true; }, { passive: true });
