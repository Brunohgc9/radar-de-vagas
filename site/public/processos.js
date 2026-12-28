import { $, S, abrir, agir, api, botao, campo, dia, el, emIso, entrada, escolha, fechar, hoje, idade, link, plural, recado, tentar, textoVaga } from './nucleo.js';
import { ETAPAS, FIM, NOMES, ORIGENS, calcular, resumir } from './calculo.js';
const MOTIVOS = ['Não disseram', 'Currículo ou perfil', 'Nota do teste', 'Desempenho técnico', 'Comportamental', 'Inglês', 'Senioridade', 'Vaga cancelada ou preenchida'];
const ativos = () => S.P.curriculos.filter(c => !c.apagado);

// Escolher um currículo já enviado ou mandar um novo no mesmo lugar.
function seletorCurriculo(atual) {
  const L = ativos(); let ultimo = ''; try { ultimo = localStorage.ultimoCurriculo ?? ''; } catch {}
  const s = escolha([['', 'Nenhum'], ...L.map(c => [c.id, c.nome]), ['novo', 'Enviar um novo…']], atual ?? (L.some(c => c.id === ultimo) ? ultimo : L.at(-1)?.id ?? ''));
  const arq = entrada('file', '', { accept: '.pdf,.docx' }), nome = entrada('text', '', { maxLength: 80, placeholder: 'Ex.: Backend em inglês v2' }), novo = el('div', 'grupo', campo('Arquivo', arq, 'PDF ou DOCX, até 4 MB.'), campo('Nome desta versão', nome));
  arq.onchange = () => { if (!nome.value && arq.files[0]) nome.value = arq.files[0].name.replace(/\.\w+$/, '').slice(0, 80); };
  s.onchange = () => { novo.hidden = s.value !== 'novo'; }; novo.hidden = s.value !== 'novo';
  return { nos: [campo('Currículo usado', s), novo], async valor() {
    let id = s.value || null;
    if (id === 'novo') { id = await enviarCurriculo(arq.files[0], nome.value); s.add(new Option(nome.value, id)); s.value = id; novo.hidden = true; }
    try { if (id) localStorage.ultimoCurriculo = id; } catch {} return id; } };
}
async function enviarCurriculo(f, nome) {
  if (!f) throw new Error('Escolha o arquivo do currículo.'); if (!nome.trim()) throw new Error('Dê um nome para esta versão.'); if (f.size > 4e6) throw new Error('O arquivo passa de 4 MB.');
  const { id } = await api('curriculo?nome=' + encodeURIComponent(nome.trim()), 'POST', f); S.P = await api('processos'); return id;
}
const formulario = (texto, campos, salvar) => { const b = el('button', 'principal', texto), f = el('form', 'grupo', ...campos, b); f.onsubmit = e => { e.preventDefault(); tentar(b, salvar); }; return f; };

export function abrirAplicar(v) {
  const n = calcular(S.P).google, cv = seletorCurriculo(), quando = entrada('date', hoje(), { max: hoje(), required: true }), origem = escolha(Object.entries(ORIGENS), v ? 'radar' : 'site');
  const emp = entrada('text', '', { required: true, maxLength: 80 }), tit = entrada('text', '', { required: true, maxLength: 200 }), url = entrada('url', '', { maxLength: 600, placeholder: 'https://' });
  abrir(v ? 'Marcar candidatura' : 'Adicionar candidatura',
    v && el('p', 'suave', `${v.titulo}, ${v.empresa}`),
    v?.empresa === 'Google' && el('p', n >= 3 ? 'alerta' : 'suave', `O Google aceita 3 candidaturas a cada 30 dias. Você registrou ${n} nesse período.`),
    formulario('Salvar candidatura', [...(v ? [] : [campo('Empresa', emp), campo('Vaga', tit), campo('Link da vaga (opcional)', url)]), ...cv.nos, campo('Como chegou nela', origem), campo('Quando aplicou', quando)], async () => {
      await agir({ acao: 'aplicar', chave: v?.chave, empresa: emp.value, titulo: tit.value, url: url.value, curriculo: await cv.valor(), origem: origem.value, em: emIso(quando.value) }); fechar(); recado('Candidatura salva em Processos.');
    }));
}

const selo = c => el('span', 'selo ' + { aprovado: 'bom', oferta: 'bom', reprovado: 'ruim' }[c.situacao], { aprovado: '✓ Passei', oferta: '✓ Oferta', reprovado: '✕ Não passei', desisti: 'Desisti', 'sem resposta': 'Sem resposta', andamento: c.alcance ? NOMES[c.etapa] : 'Aguardando' }[c.situacao]);
function abrirPassei(c) {
  const prox = ETAPAS.filter(([k], i) => i > 0 && i >= c.alcance), et = escolha([...prox, ['aceita', 'Oferta aceita']], (prox.find(([k]) => k !== c.etapa) ?? ['aceita'])[0]), q = entrada('date', hoje(), { max: hoje(), required: true }), n = entrada('area', '', { rows: 4, maxLength: 2000 });
  abrir('Passei de etapa', el('p', 'suave', `${c.titulo}, ${c.empresa}`), formulario('Salvar etapa', [campo('Cheguei em', et), campo('Quando soube', q), campo('Anotações (opcional)', n, 'Data da próxima etapa, o que caiu, o que funcionou.')], async () => { await agir({ acao: 'etapa', id: c.id, tipo: et.value, em: emIso(q.value), nota: n.value }); abrirProcesso(c.id); }));
}
function abrirNaoPassei(c) {
  const m = escolha(MOTIVOS.map(x => [x, x])), q = entrada('date', hoje(), { max: hoje(), required: true }), n = entrada('area', '', { rows: 4, maxLength: 2000 });
  abrir('Não passei', el('p', 'suave', `${c.empresa}. Parou em: ${NOMES[c.etapa].toLowerCase()}.`), formulario('Salvar resultado', [campo('Motivo provável', m), campo('Quando soube', q), campo('O que você faria diferente (opcional)', n, 'Anote enquanto está fresco. É isso que melhora a próxima.')], async () => { await agir({ acao: 'etapa', id: c.id, tipo: 'reprovada', em: emIso(q.value), nota: n.value, motivo: m.value }); abrirProcesso(c.id); }));
}
function abrirNota(c) { const n = entrada('area', '', { rows: 5, maxLength: 2000, required: true }); abrir('Nova anotação', formulario('Salvar anotação', [campo('Anotação', n)], async () => { await agir({ acao: 'etapa', id: c.id, tipo: 'nota', nota: n.value, em: new Date().toISOString() }); abrirProcesso(c.id); })); }

export function abrirProcesso(id) {
  const bruto = S.P.candidaturas.find(c => c.id === id); if (!bruto) return fechar();
  const c = resumir(bruto), cv = S.P.curriculos.find(x => x.id === c.curriculo), linha = el('ol', 'historico');
  for (const e of [...c.eventos].sort((a, b) => b.em.slice(0, 10).localeCompare(a.em.slice(0, 10)) || c.eventos.indexOf(b) - c.eventos.indexOf(a))) {
    const li = el('li', FIM.includes(e.tipo) || e.tipo === 'oferta' ? (e.tipo === 'reprovada' ? 'ruim' : e.tipo === 'desisti' ? '' : 'bom') : '', el('strong', '', NOMES[e.tipo]), el('span', 'suave', ' ' + dia(e.em)));
    if (e.tipo === 'reprovada' && c.motivo) li.append(el('p', '', 'Motivo: ' + c.motivo)); if (e.nota) li.append(el('p', 'quebra', e.nota));
    if (e.tipo !== 'aplicada') li.append(botao('Desfazer', 'texto', ev => tentar(ev.target, async () => { await agir({ acao: 'apagarEtapa', id, evento: e.id }); abrirProcesso(id); }), `Desfazer ${NOMES[e.tipo]} de ${dia(e.em)}`));
    linha.append(li);
  }
  const desc = el('div'), ver = botao('Ver a descrição guardada da vaga', 'texto', b => tentar(b.target, async () => { const { detalhe } = await api('processos?detalhe=' + id); desc.replaceChildren(...textoVaga(detalhe)); }));
  const troca = seletorCurriculo(c.curriculo ?? ''), orig = escolha(Object.entries(ORIGENS), c.origem), quando = entrada('date', new Date(c.aplicou - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), { max: hoje() }), antes = quando.value;
  abrir(c.titulo, el('p', '', c.empresa, c.local ? `, ${c.local} ` : ' ', selo(c)),
    el('div', 'acoes', !c.fim && botao('Passei', 'principal', () => abrirPassei(c)), !c.fim && botao('Não passei', '', () => abrirNaoPassei(c)), botao('Anotar', '', () => abrirNota(c)), c.url && link('Página da vaga', c.url, 'botao')),
    el('h3', '', 'Histórico'), linha,
    el('h3', '', 'Currículo usado'), cv ? el('p', '', cv.apagado ? cv.nome + ' (arquivo apagado)' : (() => { const a = el('a', '', cv.nome); a.href = '/api/curriculo?id=' + cv.id; return a; })()) : el('p', 'suave', 'Nenhum anexado.'),
    c.temDetalhe && ver, desc,
    el('details', 'dobra', el('summary', '', 'Corrigir ou apagar'), formulario('Salvar correção', [...troca.nos, campo('Como chegou nela', orig), campo('Quando aplicou', quando)], async () => { await agir({ acao: 'editar', id, curriculo: await troca.valor(), origem: orig.value, ...(quando.value !== antes && { em: emIso(quando.value) }) }); abrirProcesso(id); recado('Correção salva.'); }),
      el('div', 'acoes', !c.fim && botao('Desisti deste processo', '', b => tentar(b.target, async () => { await agir({ acao: 'etapa', id, tipo: 'desisti', em: new Date().toISOString() }); abrirProcesso(id); })), botao('Apagar candidatura', 'perigo', b => { if (confirm(`Apagar a candidatura "${c.titulo}" e todo o histórico dela? Não dá para desfazer.`)) tentar(b.target, async () => { await agir({ acao: 'apagar', id }); fechar(); }); }))));
}

const GRUPOS = [['andamento', 'Em andamento', c => c.situacao === 'oferta' || (c.situacao === 'andamento' && c.alcance > 0)], ['espera', 'Aguardando resposta', c => c.situacao === 'andamento' && c.alcance === 0], ['sem', 'Sem resposta há 30 dias ou mais', c => c.situacao === 'sem resposta'], ['fim', 'Encerrados', c => ['aprovado', 'reprovado', 'desisti'].includes(c.situacao)]];
export function desenharProcessos() {
  const L = S.P.candidaturas.map(c => resumir(c)).sort((a, b) => new Date(b.ultimo.em) - new Date(a.ultimo.em)), alvo = $('processos-lista');
  alvo.replaceChildren(...GRUPOS.flatMap(([k, nome, f]) => { const g = L.filter(f); return g.length ? [el('h2', '', `${nome} (${g.length})`), el('ul', 'linhas', ...g.map(c => {
    const corpo = botao('', 'linha', () => abrirProcesso(c.id)); corpo.append(el('strong', '', c.titulo), el('span', 'suave', `${c.empresa}. ${c.fim ? 'Encerrado' : 'Última novidade'} ${idade(c.ultimo.em)}`));
    return el('li', '', corpo, selo(c), !c.fim && el('div', 'acoes', botao('Passei', '', () => abrirPassei(c), 'Passei: ' + c.titulo), botao('Não passei', '', () => abrirNaoPassei(c), 'Não passei: ' + c.titulo))); }))] : []; }));
  if (!L.length) alvo.append(el('p', 'vazio', 'Nenhuma candidatura ainda. Na aba Vagas, toque em “Apliquei” depois de se candidatar, ou adicione uma que você fez por fora.'));
  const usos = {}; for (const c of L) if (c.curriculo) usos[c.curriculo] = (usos[c.curriculo] ?? 0) + 1;
  $('curriculos-lista').replaceChildren(...ativos().map(c => { const a = el('a', '', c.nome); a.href = '/api/curriculo?id=' + c.id; return el('li', '', el('div', '', a, el('div', 'suave', `${c.tipo.toUpperCase()}, enviado em ${dia(c.em)}. Usado em ${plural(usos[c.id] ?? 0, 'candidatura', 'candidaturas')}.`)), botao('Apagar', 'texto', b => { if (confirm(`Apagar o arquivo "${c.nome}"? Não dá para desfazer.`)) tentar(b.target, async () => { await api('curriculo', 'DELETE', { id: c.id }); S.P = await api('processos'); S.mudou(); }); }, 'Apagar ' + c.nome)); }));
  if (!ativos().length) $('curriculos-lista').append(el('li', 'suave', 'Nenhum currículo enviado.'));
}
$('nova-candidatura').onclick = () => abrirAplicar(null);
$('novo-curriculo').onclick = () => { const a = entrada('file', '', { accept: '.pdf,.docx', required: true }), n = entrada('text', '', { maxLength: 80, required: true, placeholder: 'Ex.: Backend em inglês v2' }); a.onchange = () => { if (!n.value && a.files[0]) n.value = a.files[0].name.replace(/\.\w+$/, '').slice(0, 80); };
  abrir('Enviar currículo', el('p', 'suave', 'Fica no seu armazenamento privado e só abre com o seu login.'), formulario('Enviar', [campo('Arquivo', a, 'PDF ou DOCX, até 4 MB.'), campo('Nome desta versão', n, 'Um nome que ajude a comparar depois.')], async () => { await enviarCurriculo(a.files[0], n.value); S.mudou(); fechar(); recado('Currículo enviado.'); })); };
