// Baixa o estado do site antes da busca e envia o resultado depois. Uso: node sincronizar.mjs baixar|enviar
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { SITE, ACTIONS_ID_TOKEN_REQUEST_URL: U, ACTIONS_ID_TOKEN_REQUEST_TOKEN: T } = process.env;
const token = (await (await fetch(`${U}&audience=radar-de-vagas`, { headers: { Authorization: `Bearer ${T}` } })).json()).value;
async function chamar(opcoes = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${SITE}/api/coleta`, { ...opcoes, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(45000) }).catch(e => ({ ok: false, status: e.message }));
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
  const essencia = b => JSON.stringify(Object.entries(b.vagas).map(([k, v]) => [k, v.titulo, v.nivel, v.lida]).sort());
  // O armazenamento grátis limita gravações: só envia se algo mudou ou se passou 1 hora.
  if (!alertas.length && antes.geradoEm && essencia(banco) === essencia(antes) && Date.now() - new Date(antes.geradoEm) < 36e5) console.log('Nada mudou.');
  else console.log('Enviado:', JSON.stringify(await chamar({ method: 'PUT', body: JSON.stringify({ banco, alertas }) })));
}
