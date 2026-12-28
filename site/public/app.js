const $ = i => document.getElementById(i);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const link = (x, u) => { if (!/^https:\/\//.test(u)) return el('span', '', x); const a = el('a', '', x); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const api = async (rota, metodo = 'GET', dado) => {
  const r = await fetch('/api/' + rota, { method: metodo, headers: dado ? { 'Content-Type': 'application/json' } : {}, body: dado && JSON.stringify(dado) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && rota !== 'entrar') { D = null; mostrar('entrada'); }
  if (!r.ok) throw new Error(j.erro || 'Não foi possível falar com o servidor. Tente de novo.');
  return j;
};
let D = null, limite = 60, primeiro = false, convite = null, E = {};
try { E = JSON.parse(localStorage.radar || '{}'); } catch {}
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

const idade = d => { if (!d) return 'data não informada'; const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? 'agora há pouco' : h < 24 ? `há ${Math.floor(h)} h` : `há ${Math.floor(h / 24)} d`; };
const quando = v => new Date(v.publicada || v.vistaEm);
function marcar(k, s) { if (s) E[k] = s; else delete E[k]; try { localStorage.radar = JSON.stringify(E); } catch {} desenhar(); }
function desenhar() {
  const q = $('q').value.toLowerCase(), r = $('reg').value, n = $('niv').value, s = $('est').value;
  const semEmpresa = D.vagas.filter(v => (E[v.chave] || '') === s && (!r || (r === 'br' ? v.regiao !== 'exterior' : v.regiao === r)) && (!n || (n === 'fde' ? v.fde : v.nivel === n)) && (!q || (v.titulo + ' ' + v.empresa).toLowerCase().includes(q)));
  desenharEmpresas(semEmpresa);
  const L = semEmpresa.filter(v => !emp.size || emp.has(v.empresa)).sort((a, b) => quando(b) - quando(a));
  $('lista').replaceChildren(...L.slice(0, limite).map(v => {
    const li = el('li'), c = el('div'), m = el('div', 'meta');
    if (!v.base && Date.now() - new Date(v.vistaEm) < 864e5) m.append(el('span', 'nova', 'Nova '));
    if (v.fde) m.append(el('span', 'nova', 'Forward deployed '));
    m.append(`${v.empresa} · ${v.nivel === 'não informado' ? 'nível não informado' : v.nivel} · ${v.local} · ${idade(v.publicada)}`);
    c.append(link(v.titulo, v.url), m); if (v.avisos.length) c.append(el('div', 'alerta', v.avisos.join(' · ')));
    const a = el('div', 'acoes'), b = (t, x) => { const k = el('button', '', t); k.setAttribute('aria-label', `${t}: ${v.titulo}`); k.onclick = () => marcar(v.chave, x); a.append(k); };
    if (s) b('Desfazer', ''); else { b('Apliquei', 'aplicada'); b('Descartar', 'descartada'); }
    li.append(c, a); return li;
  }));
  if (!L.length) $('lista').append(el('li', '', D.vagas.length ? 'Nenhuma vaga com esses filtros.' : 'A primeira busca ainda não terminou. Volte em alguns minutos.'));
  $('mais').hidden = L.length <= limite;
  $('resumo').textContent = `${L.length} vagas nesta visão. ${D.geradoEm ? 'Lista atualizada ' + idade(D.geradoEm) + '.' : ''}`;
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
async function carregar() {
  try { D = await api('vagas'); } catch (x) { if (!D && $('entrada').hidden) { mostrar('painel'); $('resumo').textContent = x.message; } return; }
  mostrar('painel'); desenhar();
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

let ultima = Date.now(); const atualizar = () => { if (D && !document.hidden && Date.now() - ultima > 3e5) { ultima = Date.now(); carregar(); } };
document.addEventListener('visibilitychange', atualizar); setInterval(atualizar, 6e4);
carregar();
