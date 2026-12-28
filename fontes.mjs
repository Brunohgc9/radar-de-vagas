// Toda a rede passa pelo Obscura, usando os endpoints públicos das próprias páginas de carreira.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFile, rm, mkdir } from 'node:fs/promises';
import { limpar } from './filtro.mjs';
import { texto } from './detalhes.mjs';
export const dorme = ms => new Promise(r => setTimeout(r, ms));
const tmp = new URL('./tmp/', import.meta.url);
let seq = 0;

export function criarColetor(cfg) {
  async function get(url, seg = 40) {
    await mkdir(tmp, { recursive: true });
    const arq = new URL(`${process.pid}-${++seq}.txt`, tmp);
    const caminho = fileURLToPath(arq);
    try {
      await new Promise((ok, erro) => {
        const p = spawn(cfg.obscura, ['fetch', '--quiet', '--dump', 'original', '--timeout', String(seg - 5), '-o', caminho, url], { stdio: 'ignore', windowsHide: true });
        const t = setTimeout(() => { p.kill(); erro(new Error('tempo esgotado')); }, seg * 1000);
        p.on('error', e => { clearTimeout(t); erro(e); });
        p.on('exit', c => { clearTimeout(t); c === 0 ? ok() : erro(new Error('obscura saiu com ' + c)); });
      });
      return await readFile(arq, 'utf8');
    } finally { await rm(arq, { force: true }); }
  }
  // Se o servidor pedir para esperar, espera e tenta só mais uma vez.
  const json = async u => { let t = await get(u); if (/^\s*please try again later/i.test(t)) { await dorme(20000); t = await get(u); } try { return JSON.parse(t); } catch { throw new Error('resposta inesperada: ' + limpar(t).slice(0, 60)); } };
  const iso = d => { const x = new Date(typeof d === 'number' && d < 1e12 ? d * 1000 : d); return isNaN(x) || !d ? null : x.toISOString(); };
  const exige = (x, nome) => { if (!Array.isArray(x)) throw new Error('formato mudou: ' + nome); return x; };
  const F = {};   // nome -> {tipo, coletar(), detalhar?(v)}
  const nomeBonito = s => ({ hubspotjobs: 'HubSpot', doordashusa: 'DoorDash', grafanalabs: 'Grafana Labs', scaleai: 'Scale AI', purestorage: 'Pure Storage', openai: 'OpenAI', gitlab: 'GitLab', mongodb: 'MongoDB', spacex: 'SpaceX', c6bank: 'C6 Bank', quintoandar: 'QuintoAndar', ciandt: 'CI&T', rockstargames: 'Rockstar Games', riotgames: 'Riot Games', newrelic: 'New Relic', wildlifestudios: 'Wildlife Studios', sumologic: 'Sumo Logic', vtex: 'VTEX', ebanx: 'EBANX', gympass: 'Wellhub', elevenlabs: 'ElevenLabs', langchain: 'LangChain', posthog: 'PostHog', paypal: 'PayPal', redhat: 'Red Hat', hp: 'HP', hpe: 'HPE', epicgames: 'Epic Games', zoominfo: 'ZoomInfo', n26: 'N26', ifoodcarreiras: 'iFood', pagerduty: 'PagerDuty', launchdarkly: 'LaunchDarkly', sentinellabs: 'SentinelOne', sofi: 'SoFi', togetherai: 'Together AI', tripadvisor: 'Tripadvisor', wizinc: 'Wiz', andurilindustries: 'Anduril', coreweave: 'CoreWeave', cockroachlabs: 'Cockroach Labs', '1password': '1Password', clickhouse: 'ClickHouse', snapchat: 'Snap', capitalone: 'Capital One', warnerbros: 'Warner Bros. Discovery', thomsonreuters: 'Thomson Reuters', motorolasolutions: 'Motorola Solutions', ffive: 'F5', crowdstrike: 'CrowdStrike', blackrock: 'BlackRock', Ubisoft2: 'Ubisoft', grab: 'Grab' }[s] ?? s[0].toUpperCase() + s.slice(1));

  F.Google = { tipo: 'rapida', async coletar() {
    const base = 'https://www.google.com/about/careers/applications/jobs/results';
    const us = [1, 2, 3].map(p => `${base}?location=Brazil&sort_by=date&page=${p}`)
      .concat(`${base}?q=software%20engineer&target_level=INTERN_AND_APPRENTICE&sort_by=date`, `${base}?q=software%20engineer&target_level=EARLY&sort_by=date`);
    const out = [];
    for (const u of us) {
      const h = await get(u), m = h.match(/AF_initDataCallback\(\{key: 'ds:1'.*?data:(.*?), sideChannel/s);
      if (!m) throw new Error('formato mudou: Google');
      for (const j of JSON.parse(m[1])[0] ?? []) out.push({ id: j[0], titulo: j[1], url: `${base}/${j[0]}`, local: (j[9] ?? []).map(l => l[0]).join('; '), publicada: iso(j[12]?.[0]), descricao: texto(`${j[10]?.[1] ?? ''}<h3>Responsibilities</h3>${j[3]?.[1] ?? ''}<h3>Qualifications</h3>${j[4]?.[1] ?? ''}`), requisitos: limpar(j[4]?.[1]).split(/Preferred qualifications/i)[0] });
    }
    return out; } };

  F.Amazon = { tipo: 'rapida', async coletar() {
    const p = 'https://www.amazon.jobs/en/search.json?result_limit=100&sort=recent';
    const us = [0, 100, 200, 300, 400].map(o => `${p}&offset=${o}&normalized_country_code%5B%5D=BRA`).concat(`${p}&offset=0&base_query=software+development+engineer+intern`);
    const out = [];
    for (const u of us) for (const j of exige((await json(u)).jobs, 'Amazon')) out.push({ id: j.id_icims, titulo: j.title, url: 'https://www.amazon.jobs' + j.job_path, local: j.normalized_location || j.location, publicada: iso(j.posted_date), descricao: texto(`${j.description ?? ''}<h3>Basic qualifications</h3>${j.basic_qualifications ?? ''}<h3>Preferred qualifications</h3>${j.preferred_qualifications ?? ''}`), requisitos: limpar(j.basic_qualifications) });
    return out; } };

  F.Apple = { tipo: 'rapida', async coletar() {
    const h = await get('https://jobs.apple.com/en-us/search?location=brazil-BRAC&sort=newest');
    const m = h.match(/__staticRouterHydrationData = JSON\.parse\((".*?")\);/s);
    if (!m) throw new Error('formato mudou: Apple');
    return exige(JSON.parse(JSON.parse(m[1])).loaderData.search.searchResults, 'Apple').map(j => ({ id: j.id, titulo: j.postingTitle, url: `https://jobs.apple.com/en-us/details/${j.id}/${j.transformedPostingTitle}`, local: j.locations.map(l => [l.name, l.countryName].filter(Boolean).join(', ')).join('; '), publicada: iso(j.postDateInGMT), descricao: texto(j.jobSummary) })); } };

  F.Oracle = { tipo: 'rapida', async coletar() {
    const d = await json('https://eeho.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=CX_45001,limit=100,location=Brazil,sortBy=POSTING_DATES_DESC');
    return exige(d.items?.[0]?.requisitionList, 'Oracle').map(j => ({ id: j.Id, titulo: j.Title, url: `https://careers.oracle.com/jobs/#en/sites/jobsearch/job/${j.Id}`, local: j.PrimaryLocation, publicada: iso(j.PostedDate), descricao: texto(j.ShortDescriptionStr) })); } };

  F.Atlassian = { tipo: 'rapida', async coletar() {
    const h = await get('https://www.atlassian.com/company/careers/all-jobs'), out = [];
    for (const tr of h.split('<tr').slice(1)) {
      const m = tr.match(/href="\/company\/careers\/details\/(\d+)"[^>]*>(.*?)<\/a>(.*?)<\/tr>/s);
      if (m) out.push({ id: m[1], titulo: limpar(m[2]), url: `https://www.atlassian.com/company/careers/details/${m[1]}`, local: limpar(m[3]).replace(/^Remote or Remote$/, 'Remoto, país não informado') });
    }
    if (!out.length) throw new Error('formato mudou: Atlassian');
    return out; },
    async detalhar(v) { return texto((await get(v.url)).match(/<main.*?<\/main>/s)?.[0]); } };

  F.Shopify = { tipo: 'rapida', async coletar() {
    const h = await get('https://www.shopify.com/careers/disciplines/engineering-data'), out = [];
    for (const m of h.matchAll(/href="(\/careers\/[a-z0-9-]+_([a-f0-9-]{36}))"(.*?)-title"[^>]*>(.*?)<\/h3>.*?-location"[^>]*>(.*?)<\/p>/gs)) out.push({ id: m[2], titulo: limpar(m[4]), url: 'https://www.shopify.com' + m[1], local: limpar(m[5]) });
    if (!out.length) throw new Error('formato mudou: Shopify');
    return out; },
    async detalhar(v) { return texto((await get(v.url)).match(/<main.*?<\/main>/s)?.[0]); } };

  F.Spotify = { tipo: 'rapida', async coletar() {
    return exige((await json('https://api.lifeatspotify.com/wp-json/animal/v1/job/search')).result, 'Spotify').map(j => ({ id: j.id, titulo: j.text, url: `https://www.lifeatspotify.com/jobs/${j.id}`, local: (j.locations ?? []).map(l => l.location).join('; ') })); } };

  F.Netflix = { tipo: 'eightfold', async coletar() {
    const d = await json('https://explore.jobs.netflix.net/api/apply/v2/jobs?domain=netflix.com&location=Brazil&start=0&num=10');
    return exige(d.positions, 'Netflix').map(j => ({ id: j.id, titulo: j.name, url: `https://explore.jobs.netflix.net/careers/job/${j.id}`, local: (j.locations ?? [j.location]).join('; '), publicada: iso(j.t_create), descricao: texto(j.job_description) })); } };

  for (const e of cfg.eightfold) F[e.nome] = { tipo: 'eightfold', rodizio: e.rodizio ? e.buscas.length * e.paginas : 0, async coletar(_nav, giro = 0) {
      const out = [];
      let combos = e.buscas.flatMap(q => Array.from({ length: e.paginas }, (_, p) => [q, p]));
      if (e.rodizio) combos = [combos[giro % combos.length]];   // servidor com limite rígido: uma consulta por rodada
      const fim = new Set();
      for (const [i, [q, p]] of combos.entries()) {
        if (fim.has(q)) continue;
        if (i) await dorme(3500);
        const d = await json(`https://${e.host}/api/pcsx/search?domain=${e.dominio}&query=${encodeURIComponent(q)}&location=Brazil&start=${p * 10}&sort_by=timestamp`);
        const ps = exige(d.data?.positions, e.nome);
        out.push(...ps.map(j => ({ id: j.id, titulo: j.name, url: `https://${e.host}/careers/job/${j.id}`, local: j.locations.join('; '), publicada: iso(j.postedTs) })));
        if (ps.length < 10) fim.add(q);
      }
      return out; },
    async detalhar(v) { await dorme(3500); const d = JSON.parse(await get(`https://${e.host}/api/pcsx/position_details?position_id=${v.id}&domain=${e.dominio}&hl=en`)); return texto(d.data?.jobDescription); } };

  for (const s of cfg.greenhouse) F[nomeBonito(s)] = { tipo: 'rapida',
    async coletar() { return exige((await json(`https://boards-api.greenhouse.io/v1/boards/${s}/jobs`)).jobs, s).map(j => ({ id: j.id, titulo: j.title, url: j.absolute_url.replace(/^http:/, 'https:'), local: j.location?.name ?? '', publicada: iso(j.first_published ?? j.updated_at) })); },
    async detalhar(v) { return texto((await json(`https://boards-api.greenhouse.io/v1/boards/${s}/jobs/${v.id}`)).content); } };

  for (const s of cfg.ashby) F[nomeBonito(s)] = { tipo: 'rapida', async coletar() {
    return exige((await json(`https://api.ashbyhq.com/posting-api/job-board/${s}`)).jobs, s).filter(j => j.isListed !== false).map(j => ({ id: j.id, titulo: j.title + (j.employmentType === 'Intern' && !/intern/i.test(j.title) ? ' (Intern)' : ''), url: j.jobUrl, local: [j.location, ...(j.secondaryLocations ?? []).map(l => l.location)].join('; '), publicada: iso(j.publishedAt), descricao: texto(j.descriptionHtml ?? j.descriptionPlain) })); } };

  for (const s of cfg.lever) F[nomeBonito(s)] = { tipo: 'rapida', async coletar() {
    return exige(await json(`https://api.lever.co/v0/postings/${s}?mode=json`), s).map(j => ({ id: j.id, titulo: j.text, url: j.hostedUrl, local: [...new Set([j.categories?.location, ...(j.categories?.allLocations ?? []), j.country])].filter(Boolean).join('; '), publicada: iso(j.createdAt), descricao: texto([j.description ?? j.descriptionPlain, ...(j.lists ?? []).map(l => `<h3>${l.text}</h3>${l.content}`), j.additional ?? ''].join('<br>')) })); } };

  for (const s of cfg.smartrecruiters) F[nomeBonito(s)] = { tipo: 'rapida',
    async coletar() { const todas = []; for (const x of ['', '&country=br']) todas.push(...exige((await json(`https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100${x}`)).content, s));
      return todas.map(j => ({ id: j.id, titulo: j.name, url: `https://jobs.smartrecruiters.com/${s}/${j.id}`, local: [j.location?.city, j.location?.country?.toUpperCase()].filter(Boolean).join(', '), publicada: iso(j.releasedDate) })); },
    async detalhar(v) { const d = await json(`https://api.smartrecruiters.com/v1/companies/${s}/postings/${v.id}`); return texto(Object.values(d.jobAd?.sections ?? {}).map(x => `<h3>${x?.title ?? ''}</h3>${x?.text ?? ''}`).join('')); } };

  for (const w of [...cfg.workday, ...(cfg.workdayAlternado ?? [])]) {
    const [t, h, s] = w.split(' '), b = `https://${t}.${h}.myworkdayjobs.com`;
    F[nomeBonito(t)] = { tipo: 'workday', alternado: (cfg.workdayAlternado ?? []).indexOf(w) + 1, async coletar(nav) {
      const out = new Map(); let total = 0;
      await nav.comPagina(`${b}/${s}`, async js => {
        for (const q of ['Brazil', 'Brazil software', 'Brazil intern']) {
          const r = await js(`fetch('/wday/cxs/${t}/${s}/jobs',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({appliedFacets:{},limit:20,offset:0,searchText:'${q}'})}).then(async r=>JSON.stringify({s:r.status,t:await r.text()}))`);
          const { s: st, t: corpo } = JSON.parse(r);
          if (st !== 200) throw new Error('Workday respondeu ' + st);
          for (const j of exige(JSON.parse(corpo).jobPostings, t)) if (j.externalPath) {
            const dias = /today/i.test(j.postedOn) ? 0 : /yesterday/i.test(j.postedOn) ? 1 : +(j.postedOn?.match(/\d+/)?.[0] ?? 30);
            out.set(j.externalPath, { id: j.externalPath.split('_').pop(), titulo: j.title, url: `${b}/${s}${j.externalPath}`, caminho: j.externalPath, local: `${j.locationsText} (${j.externalPath.split('/')[2]?.replace(/-+/g, ' ')})`, publicada: new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10) + 'T12:00:00.000Z' });
          }
        }
      });
      return [...out.values()]; },
      async detalhar(v) { return texto((await json(`${b}/wday/cxs/${t}/${s}${v.caminho}`)).jobPostingInfo?.jobDescription); } };
  }
  return F;
}

// Navegador Obscura persistente (CDP), necessário para buscas via POST do Workday.
export async function abrirNavegador(cfg, porta = 9378) {
  const p = spawn(cfg.obscura, ['serve', '--port', String(porta)], { stdio: 'ignore', windowsHide: true });
  p.on('error', () => {});
  let v; for (let i = 0; i < 25 && !v; i++) { await dorme(300); v = await fetch(`http://127.0.0.1:${porta}/json/version`).then(r => r.json()).catch(() => null); }
  if (!v) { p.kill(); throw new Error('Obscura não abriu em modo servidor'); }
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r, e) => { ws.onopen = r; ws.onerror = e; });
  let n = 0; const espera = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); espera.get(m.id)?.(m); espera.delete(m.id); };
  const cmd = (method, params = {}, sessionId) => new Promise((ok, erro) => {
    const id = ++n, t = setTimeout(() => { espera.delete(id); erro(new Error('tempo esgotado em ' + method)); }, 25000);
    espera.set(id, m => { clearTimeout(t); m.error ? erro(new Error(m.error.message)) : ok(m.result); });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return {
    async comPagina(url, fn) {
      const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' });
      try {
        const { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
        await cmd('Page.navigate', { url }, sessionId); await dorme(1200);
        await fn(async expression => {
          const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
          if (r.exceptionDetails || typeof r.result?.value !== 'string') throw new Error('falha na página do Workday');
          return r.result.value;
        });
      } finally { await cmd('Target.closeTarget', { targetId }).catch(() => {}); }
    },
    fechar() { ws.close(); p.kill(); }
  };
}
