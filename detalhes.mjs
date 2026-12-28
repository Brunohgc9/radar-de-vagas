// Transforma a descrição bruta da vaga em texto legível e tira dela os fatos úteis. Nada aqui decide se a vaga aparece.
const ENT = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', bull: '•', hellip: '…' };
const entidades = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (t, e) => {
  if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' '; }
  return ENT[e.toLowerCase()] ?? t;
});
export function texto(html) {
  let s = entidades(entidades(String(html ?? '').replace(/<!--.*?-->/gs, '')));
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<li[^>]*>/gi, '\n• ').replace(/<br\s*\/?>|<\/?(p|div|ul|ol|h[1-6]|section|tr|table)[^>]*>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, ' ');
  s = entidades(s).replace(/[ \t\u00a0\u200b]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n[-*·●▪–] ?(?=\S)/g, '\n• ').replace(/•\s*\n+/g, '• ').replace(/\n(•)/g, '\n$1').replace(/\n{3,}/g, '\n\n').trim();
  return s.length > 9000 ? s.slice(0, 9000).replace(/\s\S*$/, '') + '…' : s;
}

const PEDEM = /^(?:[^\n]{0,30}\b)?((minimum|basic|required|key|preferred)?\s*(qualifications|requirements)|requisitos|qualifica[cç][oõ]es|who you are|about you|what (you.ll|you will|we).{0,25}(need|bring|look\w*)|you (have|might|may|bring)|what we.re looking for|you.{0,12}thrive|we.d love to|o que (esperamos|buscamos|procuramos|voc[eê] precisa)|pr[eé].requisitos)\b[^\n]{0,40}$/i;
const FIM = /^(?!•)[^\n]{0,60}\b(benefits|benef[ií]cios|perks|about (us|the (team|company))|compensation|pay range|salary|equal opportunity|sobre (n[oó]s|a empresa)|what we offer|o que oferecemos|responsibilities|responsabilidades|our commitment|how to apply|life at)\b[^\n]{0,40}$/i;
function requisitos(t) {
  const L = t.split('\n').map(x => x.trim()).filter(Boolean), out = [];
  const titulo = r => L.findIndex(x => !x.startsWith('•') && x.length < 90 && r.test(x)), exato = titulo(/^(basic|minimum) qualifications/i);
  for (let i = exato >= 0 ? exato : titulo(PEDEM); i >= 0 && ++i < L.length && out.length < 14;) {
    const x = L[i];
    if (FIM.test(x) && !PEDEM.test(x)) break;
    if (x.startsWith('•')) out.push(x.replace(/^•\s*/, '').slice(0, 320)); else if (out.length && x.length > 140) break;
  }
  return out;
}
const TEC = { Python: /\bpython\b/i, Java: /\bjava\b(?!\s*script)/i, JavaScript: /\bjavascript\b/i, TypeScript: /\btypescript\b/i, 'C++': /c\+\+/i, 'C#': /\bc#|\.net\b/i, Go: /\bgolang\b|\bGo\b(?=[,)/]| or | and )/, Rust: /\brust\b/i, Ruby: /\bruby\b/i, PHP: /\bphp\b/i, Kotlin: /\bkotlin\b/i, Swift: /\bswift\b/i, Scala: /\bscala\b/i, React: /\breact\b/i, Angular: /\bangular\b/i, 'Node.js': /\bnode\.?js\b/i, SQL: /\bsql\b/i, AWS: /\baws\b|amazon web services/i, Azure: /\bazure\b/i, 'Google Cloud': /\bgcp\b|google cloud/i, Kubernetes: /\bkubernetes\b|\bk8s\b/i, Docker: /\bdocker\b/i, Terraform: /\bterraform\b/i, Linux: /\blinux\b/i, Spark: /\bspark\b/i, Kafka: /\bkafka\b/i, 'Machine learning': /machine learning|\bpytorch\b|\btensorflow\b/i, LLMs: /\bllms?\b|generative ai|\brag\b/i };
const VALOR = /(?:R\$|US\$|C\$|A\$|\$|€|£)\s?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?\s?[kK]?/.source;
export function extrair(v) {
  const t = texto(v.descricao); if (t.length < 40) return null;
  const topo = `${v.titulo} ${v.local}`, faixa = t.match(new RegExp(`${VALOR}\\s*(?:USD|BRL|CAD|EUR|GBP)?\\s*(?:-|–|—|to|a|até|and|e)\\s*${VALOR}`));
  const modelo = /h[ií]brid/i.test(topo) ? 'híbrido' : /remot|home.?office/i.test(topo) ? 'remoto' : /\bhybrid\b|h[ií]brido/i.test(t) ? 'híbrido' : /\b(fully remote|100% remot\w+|remote.first|this (role|position) is remote|trabalho remoto|home.?office)\b/i.test(t) ? 'remoto' : /\b(on.?site|in.office|presencial)\b/i.test(t) ? 'presencial' : null;
  return { texto: t, requisitos: requisitos(t), modelo, salario: faixa?.[0].replace(/\s+/g, ' ').trim() ?? null, tecnologias: Object.entries(TEC).filter(([, r]) => r.test(t)).map(([n]) => n).slice(0, 12) };
}
