// Baixa o estado do site antes da busca e envia o resultado depois. Uso: node sincronizar.mjs baixar|enviar
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const { SITE, ACTIONS_ID_TOKEN_REQUEST_URL: U, ACTIONS_ID_TOKEN_REQUEST_TOKEN: T } = process.env;
const token = (await (await fetch(`${U}&audience=radar-de-vagas`, { headers: { Authorization: `Bearer ${T}` } })).json()).value;
async function chamar(opcoes = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${SITE}/api/coleta`, { ...opcoes, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, signal: AbortSignal.timeout(45000) }).catch(e => ({ ok: false, status: e.message }));
    if (r.ok) return r.json();
    if (i === 2) throw new Error('site respondeu ' + r.status);
    await new Promise(s => setTimeout(s, 4000));
  }
}
if (process.argv[2] === 'baixar') {
  const t = JSON.stringify(await chamar());
  await mkdir('dados', { recursive: true });
  await writeFile('dados/vagas.json', t); await writeFile('dados/antes.json', t);
} else {
  const banco = JSON.parse(await readFile('dados/vagas.json', 'utf8')), antes = JSON.parse(await readFile('dados/antes.json', 'utf8')), alertas = JSON.parse(await readFile('alertas.json', 'utf8'));
  const detalhes = JSON.parse(await readFile('dados/detalhes.json', 'utf8')), nd = Object.keys(detalhes).length;
  const essencia = b => JSON.stringify(Object.entries(b.vagas).map(([k, v]) => [k, v.titulo, v.nivel, v.lida]).sort());
  // O armazenamento grátis limita gravações: vaga nova vai na hora; o resto espera juntar.
  const min = antes.geradoEm ? (Date.now() - new Date(antes.geradoEm)) / 6e4 : Infinity, mudou = nd > 0 || essencia(banco) !== essencia(antes);
  if (!alertas.length && nd < 15 && min < (mudou ? 30 : 60)) console.log(mudou ? 'Mudança pequena, vai na próxima.' : 'Nada mudou.');
  else console.log('Enviado:', JSON.stringify(await chamar({ method: 'PUT', body: gzipSync(JSON.stringify({ banco, alertas, detalhes })) })));
}
