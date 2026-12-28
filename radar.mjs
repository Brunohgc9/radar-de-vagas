import { readFile, writeFile, rename, mkdir, rm, stat } from 'node:fs/promises';
import { criarColetor, abrirNavegador } from './fontes.mjs';
import { triagem, classificar } from './filtro.mjs';
import { extrair } from './detalhes.mjs';
const aqui = p => new URL(p, import.meta.url);
const lerJson = async (p, padrao) => { try { return JSON.parse(await readFile(aqui(p), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return padrao; throw e; } };
const gravar = async (p, s) => { await writeFile(aqui(p + '.novo'), s); await rename(aqui(p + '.novo'), aqui(p)); };
await mkdir(aqui('./dados/'), { recursive: true });

// Trava: impede duas rodadas ao mesmo tempo (expira em 10 min).
const trava = aqui('./trava');
try { if (Date.now() - (await stat(trava)).mtimeMs > 6e5) await rm(trava); } catch {}
try { await writeFile(trava, String(process.pid), { flag: 'wx' }); } catch { console.log('Já existe uma busca em andamento.'); process.exit(0); }

let nav;
try {
  const cfg = await lerJson('./config.json');
  cfg.obscura = process.env.OBSCURA ?? cfg.obscura;
  const banco = await lerJson('./dados/vagas.json', { vagas: {}, fontes: {} });
  banco.ignoradas ??= {};   // vagas que a descrição mostrou serem sênior: não reler a cada rodada
  const F = criarColetor(cfg), t0 = Date.now(), agora = new Date().toISOString(), novas = [], detalhes = {};   // detalhes: só o que o site ainda não tem
  let cota = 90;   // descrições antigas a completar por rodada

  async function rodar(nome) {
    const f = F[nome], st = banco.fontes[nome] ??= {};
    try {
      const giro = Math.floor(Date.now() / 6e5), primeira = !st.desde || (f.rodizio && Date.now() - new Date(st.desde) < 3 * 36e5), lista = await f.coletar(nav, giro), vistos = new Set();
      let lidas = 0;
      for (const v of lista) {
        if (!v.id || !v.titulo || !/^https:\/\//.test(v.url)) continue;
        const chave = `${nome}:${v.id}`; if (vistos.has(chave)) continue; vistos.add(chave);
        const tri = triagem(v); if (!tri) { vistos.delete(chave); continue; }
        const velha = banco.vagas[chave];
        if (banco.ignoradas[chave] && !v.descricao) { banco.ignoradas[chave] = agora; vistos.delete(chave); continue; }
        let descricao = v.descricao, cl;
        if (!descricao && velha?.lida && (velha.det || !f.detalhar || cota <= 0)) cl = { nivel: velha.nivel, avisos: velha.avisos };
        else {
          if (velha?.lida && !velha.det) cota--;
          if (!descricao && f.detalhar && (!f.rodizio || lidas++ < 2)) descricao = await f.detalhar(v).catch(() => '');
          cl = classificar({ ...v, descricao }, tri);
        }
        if (!cl) { banco.ignoradas[chave] = agora; vistos.delete(chave); continue; }
        const extra = descricao && !velha?.det ? extrair({ ...v, descricao }) : null;
        if (extra) detalhes[chave] = extra;
        const nova = { titulo: v.titulo, url: v.url, local: v.local, publicada: v.publicada, empresa: nome, ...tri, ...cl, lida: !!descricao || !!velha?.lida, det: !!extra || !!velha?.det, modelo: extra?.modelo ?? velha?.modelo ?? null, salario: extra?.salario ?? velha?.salario ?? null, vistaEm: velha?.vistaEm ?? agora, ultimaVez: agora, base: velha ? velha.base : primeira };
        banco.vagas[chave] = nova;
        if (!velha && !primeira) novas.push(nova);
      }
      for (const k of Object.keys(banco.vagas)) if (k.startsWith(nome + ':') && !vistos.has(k) && !(f.rodizio && Date.now() - new Date(banco.vagas[k].ultimaVez) < 1728e5)) delete banco.vagas[k];
      Object.assign(st, { desde: st.desde ?? agora, ultimoOk: agora, total: lista.length, erro: null });
    } catch (e) { st.erro = String(e.message ?? e).slice(0, 120); }
  }
  async function fila(nomes, n, pausa = 0) { const q = [...nomes]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift());) { await rodar(x); if (pausa) await new Promise(r => setTimeout(r, pausa)); } })); }
  const filtro = process.argv.find(a => a.startsWith('--so='))?.slice(5).split(',');
  const nomes = Object.keys(F).filter(n => !filtro || filtro.includes(n)), tipo = t => nomes.filter(n => F[n].tipo === t);
  for (const n of Object.keys(banco.fontes)) if (!F[n]) { delete banco.fontes[n]; for (const k of Object.keys(banco.vagas)) if (k.startsWith(n + ':')) delete banco.vagas[k]; }
  await Promise.all([
    fila(tipo('rapida'), 8),
    fila(tipo('eightfold'), 1, 3500),   // esse servidor limita chamadas em paralelo
    (async () => { const w = tipo('workday'); if (!w.length) return; try { nav = await abrirNavegador(cfg); } catch (e) { for (const n of w) (banco.fontes[n] ??= {}).erro = String(e.message); return; } // O Workday limita consultas: começa por quem está há mais tempo sem leitura e para depois de 3 recusas.
      const idade = n => new Date(banco.fontes[n]?.ultimoOk ?? 0).getTime(); let recusas = 0;
      const q = w.sort((a, b) => idade(a) - idade(b)).slice(0, 20);
      await Promise.all(Array.from({ length: 3 }, async () => { for (let n; recusas < 3 && (n = q.shift());) { await rodar(n); if (/429/.test(banco.fontes[n].erro)) recusas++; } }));
    })()
  ]);

  for (const [k, d] of Object.entries(banco.ignoradas)) if (Date.now() - new Date(d) > 7 * 864e5) delete banco.ignoradas[k];
  Object.assign(banco, { geradoEm: agora, manuais: cfg.manuais });
  await gravar('./dados/vagas.json', JSON.stringify(banco));
  await gravar('./dados/detalhes.json', JSON.stringify(detalhes));
  const alertar = novas.filter(v => v.regiao !== 'exterior').sort((a, b) => new Date(b.publicada ?? agora) - new Date(a.publicada ?? agora));
  await gravar('./alertas.json', JSON.stringify(alertar.map(v => ({ empresa: v.empresa, titulo: v.titulo, texto: `${v.empresa} · ${v.nivel} · ${v.local}`.slice(0, 140), url: v.url }))));
  const ruins = Object.entries(banco.fontes).filter(([, s]) => s.erro);
  const resumo = `${agora} | ${((Date.now() - t0) / 1000).toFixed(0)}s | fontes ok ${Object.keys(banco.fontes).length - ruins.length}/${Object.keys(banco.fontes).length} | vagas ${Object.keys(banco.vagas).length} | novas ${novas.length} | alertas ${alertar.length} | descrições ${Object.keys(detalhes).length}`;
  console.log(resumo); for (const [n, s] of ruins) console.log(`  falhou ${n}: ${s.erro}`);
} finally { nav?.fechar(); await rm(trava, { force: true }); }
process.exit(0);
