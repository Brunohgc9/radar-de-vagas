export const $ = i => document.getElementById(i);
export const el = (t, c, ...x) => { const e = document.createElement(t); if (c) e.className = c; e.append(...x.filter(k => k != null && k !== false)); return e; };
export const botao = (texto, classe, fn, rotulo) => { const b = el('button', classe, texto); b.type = 'button'; if (rotulo) b.setAttribute('aria-label', rotulo); b.onclick = fn; return b; };
export const link = (x, u, c = '') => { if (!/^https?:\/\//.test(u ?? '')) return el('span', c, x); const a = el('a', c, x); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
export const S = { D: null, P: null, sair: () => {}, mudou: () => {} };   // D: vagas; P: processos
export async function api(rota, metodo = 'GET', dado) {
  const bruto = dado instanceof Blob, r = await fetch('/api/' + rota, { method: metodo, headers: dado && !bruto ? { 'Content-Type': 'application/json' } : {}, body: bruto ? dado : dado && JSON.stringify(dado) }).catch(() => { throw new Error('Sem conexão. Tente de novo.'); });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && rota !== 'entrar') S.sair();
  if (!r.ok) throw new Error(j.erro || 'Não foi possível falar com o servidor. Tente de novo.');
  return j;
}
export async function agir(acao) { S.P = await api('processos', 'POST', acao); S.mudou(); }
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const idade = d => { if (!d) return 'sem data'; const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? 'agora há pouco' : h < 24 ? `há ${Math.floor(h)} h` : h < 48 ? 'ontem' : `há ${Math.floor(h / 24)} dias`; };
export const dia = d => new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(new Date(d).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
export const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const emIso = v => !v || v === hoje() ? new Date().toISOString() : new Date(v + 'T12:00:00').toISOString();
export function recado(t) { const r = $('recado'); r.textContent = t; r.hidden = false; clearTimeout(recado.t); recado.t = setTimeout(() => { r.hidden = true; }, 4500); }
export const tentar = async (b, fn) => { b.disabled = true; try { await fn(); return true; } catch (e) { recado(e.message); return false; } finally { b.disabled = false; } };

// Painel único, reaproveitado por todas as telas.
const P = $('painel-lateral');
export function abrir(titulo, ...corpo) {
  $('pl-titulo').textContent = titulo; $('pl-corpo').replaceChildren(...corpo.filter(Boolean));
  if (!P.open) P.showModal(); P.scrollTop = 0;
}
export const fechar = () => { if (P.open) P.close(); };
$('pl-fechar').onclick = fechar;
if (!('closedBy' in HTMLDialogElement.prototype)) {
  let fora = false; const ehFora = e => { const r = P.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  P.addEventListener('pointerdown', e => { fora = ehFora(e); }); P.addEventListener('pointerup', e => { if (fora && ehFora(e)) fechar(); });
}
export const campo = (nome, controle, dica) => { const l = el('label', 'campo', el('span', '', nome), controle); if (dica) l.append(el('small', '', dica)); return l; };
export const escolha = (opcoes, valor) => { const s = el('select'); s.append(...opcoes.map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); s.value = valor ?? opcoes[0]?.[0]; return s; };
export const entrada = (tipo, valor = '', extra = {}) => Object.assign(el(tipo === 'area' ? 'textarea' : 'input'), tipo === 'area' ? {} : { type: tipo }, { value: valor }, extra);

export function textoVaga(d) {
  if (!d) return [el('p', 'suave', 'A descrição desta vaga ainda não foi coletada. Abra a página oficial para ler tudo.')];
  const o = [];
  if (d.requisitos.length) o.push(el('h3', '', 'O que pedem'), el('ul', 'topicos', ...d.requisitos.map(r => el('li', '', r))));
  if (d.tecnologias.length) o.push(el('h3', '', 'Tecnologias citadas'), el('p', '', d.tecnologias.join(', ')));
  const c = el('div', 'descricao'); let ul = null;
  for (const x of d.texto.split('\n')) { const t = x.trim(); if (!t) { continue; } if (t.startsWith('•')) { if (!ul) c.append(ul = el('ul', 'topicos')); ul.append(el('li', '', t.slice(1).trim())); } else { ul = null; c.append(el('p', '', t)); } }
  const det = el('details', 'dobra', el('summary', '', 'Descrição completa'), c); det.open = !d.requisitos.length; o.push(det); return o;
}
