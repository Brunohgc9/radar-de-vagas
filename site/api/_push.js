import { sendNotification } from 'web-push';
import { gravar, ler } from './_comum.js';
// Só serviços de push conhecidos, para o servidor nunca chamar endereço arbitrário.
export const endpointOk = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+(\.[a-z0-9-]+)*\.(push\.apple\.com|notify\.windows\.com))$/.test(x.hostname); } catch { return false; } };
export async function avisar(itens) {
  const [dono, lista] = await Promise.all([ler('dono.json'), ler('inscricoes.json')]);
  if (!dono || !lista?.length || !itens.length) return { enviados: 0, aparelhos: lista?.length ?? 0 };
  const vapidDetails = { subject: 'https://github.com/Brunohgc9/radar-de-vagas', ...dono.vapid };
  const mortas = new Set(); let enviados = 0;
  await Promise.all(lista.flatMap(s => itens.map(i => sendNotification(s, JSON.stringify(i), { vapidDetails, TTL: 86400, urgency: 'high', timeout: 8000 })
    .then(() => { enviados++; }, e => { if (e.statusCode === 404 || e.statusCode === 410) mortas.add(s.endpoint); else console.error('push falhou', e.statusCode ?? e.message); }))));
  if (mortas.size) await gravar('inscricoes.json', lista.filter(s => !mortas.has(s.endpoint)));
  return { enviados, aparelhos: lista.length };
}
