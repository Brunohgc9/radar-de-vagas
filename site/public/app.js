import { $, S, abrir, agir, api, botao, el, fechar, idade, link, recado, tentar, textoVaga } from './nucleo.js';
import { calcular } from './calculo.js';
import { abrirAplicar, abrirProcesso, desenharProcessos } from './processos.js';
import { desenharMetricas } from './metricas.js';
import { desenharGuia } from './guia.js';
let D = null, limite = 60, primeiro = false, convite = null;
S.sair = () => { D = S.D = null; fechar(); mostrar('entrada'); };
S.mudou = () => { if (D) desenharTela(); };
let emp = new Set(); try { emp = new Set(JSON.parse(localStorage.empresas || '[]')); } catch {}
const mostrar = q => { $('entrada').hidden = q !== 'entrada'; $('painel').hidden = q !== 'painel'; };

$('trocar').onclick = () => {
  primeiro = !primeiro; $('campo-codigo').hidden = $('dica').hidden = !primeiro; $('codigo').required = primeiro;
  $('senha').autocomplete = primeiro ? 'new-password' : 'current-password'; $('senha').minLength = primeiro ? 12 : 0;
  $('enviar').textContent = primeiro ? 'Criar senha e entrar' : 'Entrar'; $('trocar').textContent = primeiro ? 'Já tenho senha' : 'Primeiro acesso ou esqueci a senha'; $('erro').textContent = '';
  (primeiro ? $('codigo') : $('senha')).focus();
};
$('login').onsubmit = async e => {
  e.preventDefault(); $('erro').textContent = ''; $('enviar').disabled = true;
  try { await api('entrar', 'POST', { senha: $('senha').value, ...(primeiro && { codigo: $('codigo').value }) }); $('login').reset(); await carregar(); }
  catch (x) { $('erro').textContent = x.message; } finally { $('enviar').disabled = false; }
};
$('sair').onclick = async () => { await desligar().catch(() => {}); await api('entrar', 'DELETE').catch(() => {}); location.reload(); };

const TELAS = { vagas: desenhar, processos: desenharProcessos, metricas: desenharMetricas, guia: desenharGuia };
const tela = () => TELAS[location.hash.slice(1)] ? location.hash.slice(1) : 'vagas';
function desenharTela() {
  const t = tela();
  for (const k in TELAS) { $('tela-' + k).hidden = k !== t; const a = document.querySelector(`nav a[href="#${k}"]`); if (k === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  TELAS[t]();
}
addEventListener('hashchange', () => { if (D) { desenharTela(); scrollTo(0, 0); } });

const quando = v => new Date(v.publicada || v.vistaEm), nova = v => !v.base && Date.now() - new Date(v.vistaEm) < 864e5;
const aplicadas = () => new Map(S.P.candidaturas.filter(c => c.chave).map(c => [c.chave, c.id]));
const estadoDe = (v, A) => A.has(v.chave) ? 'aplicada' : S.P.descartadas[v.chave] ? 'descartada' : '';
const fatos = v => [v.nivel === 'não informado' ? 'nível não informado' : v.nivel, v.fde && 'forward deployed', v.modelo, v.salario].filter(Boolean);
const descartar = (v, desfazer) => b => tentar(b.target, async () => { await agir({ acao: 'descartar', chave: v.chave, desfazer }); fechar(); recado(desfazer ? 'A vaga voltou para a lista.' : 'Vaga descartada. Ela continua no filtro “Descartadas”.'); });
function acoesVaga(v, A) {
  const s = estadoDe(v, A), r = x => `${x}: ${v.titulo}, ${v.empresa}`;
  if (s === 'aplicada') return [botao('Ver processo', '', () => abrirProcesso(A.get(v.chave)), r('Ver processo'))];
  return [botao('Apliquei', '', () => abrirAplicar(v), r('Apliquei')), s ? botao('Restaurar', 'texto', descartar(v, true), r('Restaurar')) : botao('Descartar', 'texto', descartar(v, false), r('Descartar'))];
}
async function abrirVaga(v) {
  const corpo = el('div', '', el('p', 'suave', 'Carregando a descrição…')), n = v.empresa === 'Google' ? calcular(S.P).google : null;
  abrir(v.titulo, el('p', '', el('strong', '', v.empresa), `, ${v.local}`), el('p', 'etiquetas', ...fatos(v).map(x => el('span', 'etiqueta', x))), el('p', 'suave', `Publicada ${idade(v.publicada)}. O radar viu ${idade(v.vistaEm)}.`),
    v.avisos.length ? el('p', 'alerta', 'Atenção: ' + v.avisos.join('; ') + '.') : null, n != null ? el('p', n >= 3 ? 'alerta' : 'suave', `O Google aceita 3 candidaturas a cada 30 dias. Você registrou ${n}.`) : null,
    el('div', 'acoes', link('Abrir e aplicar', v.url, 'botao principal'), ...acoesVaga(v, aplicadas())), corpo);
  try { const { detalhe } = await api('vagas?detalhe=' + encodeURIComponent(v.chave)); corpo.replaceChildren(...textoVaga(detalhe)); } catch (e) { corpo.replaceChildren(el('p', 'alerta', e.message)); }
}
const periodo = d => { const a = new Date(); a.setHours(0, 0, 0, 0); const n = (a - new Date(d)) / 864e5; return n <= 0 ? 'Hoje' : n <= 1 ? 'Ontem' : n <= 7 ? 'Últimos 7 dias' : n <= 30 ? 'Últimos 30 dias' : 'Mais antigas'; };
function desenhar() {
  const q = $('q').value.trim().toLowerCase(), r = $('reg').value, n = $('niv').value, s = $('est').value, A = aplicadas();
  const semEmpresa = D.vagas.filter(v => estadoDe(v, A) === s && (!r || (r === 'br' ? v.regiao !== 'exterior' : v.regiao === r)) && (!n || (n === 'fde' ? v.fde : v.nivel === n)) && (!q || `${v.titulo} ${v.empresa} ${v.local} ${(v.tecnologias ?? []).join(' ')}`.toLowerCase().includes(q)));
  desenharEmpresas(semEmpresa);
  const L = semEmpresa.filter(v => !emp.size || emp.has(v.empresa)).sort((a, b) => quando(b) - quando(a)), partes = []; let atual = '', ul;
  for (const v of L.slice(0, limite)) {
    const p = periodo(quando(v)); if (p !== atual) { atual = p; partes.push(el('h2', '', p), ul = el('ul', 'linhas')); }
    const b = botao('', 'linha', () => abrirVaga(v)); b.append(el('strong', '', v.titulo), el('span', 'suave', `${v.empresa}, ${v.local}`), el('span', 'etiquetas', nova(v) && el('span', 'etiqueta nova', 'Nova'), ...fatos(v).map(x => el('span', 'etiqueta', x)), ...v.avisos.map(x => el('span', 'etiqueta alerta', x))));
    ul.append(el('li', '', b, el('time', 'suave', idade(v.publicada)), el('div', 'acoes', ...acoesVaga(v, A))));
  }
  $('lista').replaceChildren(...partes);
  if (!L.length) $('lista').append(el('p', 'vazio', D.vagas.length ? 'Nenhuma vaga com esses filtros.' : 'A primeira busca ainda não terminou. Volte em alguns minutos.'));
  $('mais').hidden = L.length <= limite;
  $('resumo').textContent = `${L.length} ${L.length === 1 ? 'vaga' : 'vagas'}${D.geradoEm ? ', lista atualizada ' + idade(D.geradoEm) : ''}`;
}
// Várias empresas ao mesmo tempo; a escolha fica salva neste aparelho. O número respeita os outros filtros.
let caixas = new Map();
function desenharEmpresas(vagas) {
  const n = {}; for (const v of vagas) n[v.empresa] = (n[v.empresa] || 0) + 1;
  const nomes = [...new Set([...Object.keys(D.fontes), ...D.vagas.map(v => v.empresa), ...emp])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (nomes.length !== caixas.size || nomes.some(x => !caixas.has(x))) {
    caixas = new Map(nomes.map(x => {
      const l = el('label'), c = el('input'), q = el('span'); c.type = 'checkbox';
      c.onchange = () => { c.checked ? emp.add(x) : emp.delete(x); salvarEmpresas(); };
      l.append(c, x + ' ', q); return [x, { l, c, q }];
    }));
    $('emp-lista').replaceChildren(...[...caixas.values()].map(x => x.l));
  }
  const q = $('emp-q').value.trim().toLowerCase();
  for (const [x, k] of caixas) { k.c.checked = emp.has(x); k.q.textContent = n[x] || 0; k.l.hidden = !x.toLowerCase().includes(q); }
  const s = [...emp]; $('emp-limpar').disabled = !s.length;
  $('emp-titulo').textContent = !s.length ? 'Todas as empresas' : s.length <= 3 ? 'Empresas: ' + s.join(', ') : `Empresas: ${s.slice(0, 2).join(', ')} e mais ${s.length - 2}`;
}
let espera;
function salvarEmpresas() { limite = 60; try { localStorage.empresas = JSON.stringify([...emp]); } catch {} desenhar(); textoAvisos(); clearTimeout(espera); espera = setTimeout(sincronizarAvisos, 1500); }
// Os avisos deste aparelho seguem as empresas marcadas.
const chaveEmp = () => JSON.stringify([...emp].sort());
async function enviarAparelho(s) { const k = chaveEmp(); await api('aparelho', 'POST', { ...s.toJSON(), empresas: [...emp] }); try { localStorage.avisosDe = k; } catch {} }
async function sincronizarAvisos() {
  const s = await inscricao(); if (!s || localStorage.avisosDe === chaveEmp()) return textoAvisos();
  try { await enviarAparelho(s); textoAvisos(); } catch { $('emp-avisos').textContent = 'Não deu para atualizar os avisos. Vou tentar de novo quando você reabrir o app.'; }
}
async function textoAvisos() { $('emp-avisos').textContent = !await inscricao() ? '' : emp.size ? 'Os avisos deste aparelho seguem só as empresas marcadas.' : 'Sem empresa marcada, os avisos chegam de todas.'; }
$('emp-limpar').onclick = () => { emp.clear(); salvarEmpresas(); };
$('emp-q').addEventListener('input', () => { if (D) desenhar(); });
// As marcações antigas ficavam só no aparelho; passam para a conta uma única vez.
async function trazerDoAparelho() {
  let E; try { E = JSON.parse(localStorage.radar || 'null'); } catch {} if (!E) return;
  const tem = new Set(D.vagas.map(v => v.chave)), A = aplicadas(), lote = Object.entries(E).flatMap(([chave, s]) => s === 'descartada' ? [{ acao: 'descartar', chave }] : s === 'aplicada' && tem.has(chave) && !A.has(chave) ? [{ acao: 'aplicar', chave, nota: 'Trazida das marcações antigas. Confira a data.' }] : []);
  try { for (let i = 0; i < lote.length; i += 300) S.P = await api('processos', 'POST', { lote: lote.slice(i, i + 300) }); localStorage.radarAntigo = localStorage.radar; delete localStorage.radar; } catch {}
}
async function carregar() {
  try { const [d, p] = await Promise.all([api('vagas'), api('processos')]); D = S.D = d; S.P = p; } catch (x) { if (!D && $('entrada').hidden) { mostrar('painel'); $('resumo').textContent = x.message; } return; }
  mostrar('painel'); await trazerDoAparelho(); desenharTela();
  $('manuais').replaceChildren('Sem coleta automática, confira direto: ', ...Object.entries(D.manuais).flatMap(([n, u], i) => [i ? ', ' : '', link(n, u)]));
  $('fontes').replaceChildren(...Object.entries(D.fontes).map(([n, s]) => el('div', s.erro ? 'alerta' : '', `${n}: ${s.erro ? 'falhou na última busca' : s.total + ' vagas lidas'}`)));
  await situacao(); await sincronizarAvisos();
}
for (const i of ['q', 'reg', 'niv', 'est']) $(i).addEventListener('input', () => { limite = 60; if (D) desenhar(); });
$('mais').onclick = () => { limite += 60; desenhar(); };

// Notificações e instalação
const temPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const registro = 'serviceWorker' in navigator ? navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);
const inscricao = async () => temPush ? (await registro)?.pushManager.getSubscription() : null;
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; if (D) situacao(); });
addEventListener('appinstalled', () => { convite = null; if (D) situacao(); });
async function situacao(msg) {
  const s = await inscricao(), t = $('aviso-texto'), b = $('aviso-acao'); let mostra = true;
  $('testar').hidden = $('desligar').hidden = !s; $('instalar').hidden = !convite; b.hidden = false;
  if (s) { mostra = !!convite; t.textContent = 'Instale o radar para abrir como aplicativo.'; b.hidden = true; }
  else if (ios && !instalado) { t.textContent = 'No iPhone, toque em Compartilhar e em Adicionar à Tela de Início. Abra o app por lá para ligar as notificações.'; b.hidden = true; }
  else if (!temPush) { t.textContent = 'Este navegador não recebe notificações. Abra no Chrome, Edge ou Firefox.'; b.hidden = true; }
  else if (Notification.permission === 'denied') { t.textContent = 'As notificações estão bloqueadas. Libere nas configurações deste site no navegador.'; b.hidden = true; }
  else { t.textContent = msg || 'Receba um aviso assim que aparecer uma vaga nova no Brasil ou remota.'; b.textContent = 'Ativar notificações'; }
  $('aviso').hidden = !mostra;
}
$('aviso-acao').onclick = async () => {
  const b = $('aviso-acao'); b.disabled = true;
  try {
    if (await Notification.requestPermission() !== 'granted') return await situacao();
    const reg = await registro; if (!reg) throw 0;
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(D.chavePush) });
    try { await enviarAparelho(s); } catch (e) { await s.unsubscribe(); throw e; }
    await api('aparelho', 'POST', { teste: true }); await situacao();
  } catch { await situacao('Não deu para ativar agora. Tente de novo.'); } finally { b.disabled = false; }
};
$('instalar').onclick = async () => { const c = convite; convite = null; await c?.prompt(); await situacao(); };
$('testar').onclick = async () => { try { const r = await api('aparelho', 'POST', { teste: true }); $('retorno').textContent = r.enviados ? 'Teste enviado.' : 'Nenhum aparelho recebeu. Desligue e ative de novo.'; } catch (x) { $('retorno').textContent = x.message; } };
async function desligar() { const s = await inscricao(); if (!s) return; await api('aparelho', 'DELETE', { endpoint: s.endpoint }); await s.unsubscribe(); }
$('desligar').onclick = async () => { try { await desligar(); $('retorno').textContent = 'Notificações desligadas neste aparelho.'; await situacao(); } catch (x) { $('retorno').textContent = x.message; } };

let ultima = Date.now(); const atualizar = () => { if (D && !document.hidden && !$('painel-lateral').open && Date.now() - ultima > 3e5) { ultima = Date.now(); carregar(); } };
document.addEventListener('visibilitychange', atualizar); setInterval(atualizar, 6e4);
carregar();
