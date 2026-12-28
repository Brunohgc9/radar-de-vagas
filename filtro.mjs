// Filtra por tipo de vaga (tecnologia) e nível (estágio, júnior, pleno). Não olha linguagem, stack nem idioma.
export const limpar = s => String(s ?? '').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;|&amp;nbsp;/g,' ').replace(/&amp;/g,'&').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

const TEC = /software|develop(er|ment eng)|desenvolvedor|programador|\bswe\b|\bsde\b|back.?end|front.?end|full.?stack|forward.deployed|\bfde\b|(solutions?|support|platform|cloud|data|ml|machine learning|ai|security|devops|site reliability|systems?|infrastructure|product|implementation|integration|deployment|deployed|applied ai|firmware|embedded|test|qa|automation|network|mobile|android|ios|application|customer|field|partner|web|quality|performance|agent) engineer|engenh.*(software|dados|ia\b|ml|nuvem|cloud|plataforma)|engineer.*(software|backend|platform|intern)|\bsre\b|devops|ingenier.*software|analista.*(sistemas|desenvolvimento(?! (de )?neg))/i;
const ESTAGIO = /\b(intern|interns|internship|est[aá]gi\w*|trainee|apprentice\w*|aprendiz|co-?op|working student)\b/i;
const ESTAGIO_TEC = /tech|engineer|engenh|data|dados|comput|cloud|\bai\b|\bti\b|\bit\b|research|developer|security/i;
const JUNIOR = /\b(junior|j[uú]nior|jr|entry.level|new grad\w*|university grad\w*|early career|graduate|associate|engineer i|developer i|sde i|swe i|recent grad\w*)\b/i;
const ALTO = /\b(staff|principal|director|diretor|head|vp|vice president|distinguished|fellow|managers?|gerente|lead|leader|l[ií]der|chief|architect|arquitet[oa]|iv|v|coordenador|especialista|specialist|expert|supervisor|master)\b/i;
const SENIOR = /\b(senior|s[eê]nior|sr|iii)\b/i;
const NAO = /\b(sales|vendas|account executive|recruit\w*|marketing|legal|finance|accountant|human resources|electrical|mechanical|civil|hardware|asic|manufactur\w*|propulsion|structural|structures|welder|technician|chemical|rf|silicon|avionics|industrial|process engineer|facilities)\b/i;
const PLENO = /\b(pleno|mid|mid.level|ii|intermediate|semi.?senior|ssr)\b/i;
const OUTRA_REGIAO = /apac|emea|europe|asia|india|\buk\b|germany|canada|japan|australia/i;
const BR = /brazil|brasil|\bbra?\b|s[aã]o paulo|belo horizonte|rio de janeiro|campinas|curitiba|porto alegre|florian[oó]polis|recife|osasco|minas gerais/i;
const LATAM = /latam|latin america|am[eé]rica latina|south america|\bamericas\b|worldwide|anywhere|\bglobal\b/i;

export function regiao(local, titulo = '') {
  if (BR.test(local)) return 'brasil';
  if (LATAM.test(local) || (!OUTRA_REGIAO.test(titulo) && /^remote$/i.test(local.trim()))) return 'remoto';
  return 'exterior';
}

export function triagem(v) {           // só título + local (barato)
  const t = v.titulo;
  const fde = /for?ward.deployed|\bfde\b|deployed (software |ai |ml )?engineer/i.test(t);
  const estagio = ESTAGIO.test(t);
  if (!fde && (estagio ? !(TEC.test(t) || ESTAGIO_TEC.test(t)) : !TEC.test(t))) return null;
  if (ALTO.test(t) || NAO.test(t) || (SENIOR.test(t) && !fde)) return null;
  const nivel = estagio ? 'estágio' : JUNIOR.test(t) ? 'júnior' : SENIOR.test(t) ? 'sênior' : PLENO.test(t) ? 'pleno' : 'não informado';
  const reg = regiao(v.local || '', t);
  // Fora do Brasil só o que tem chance real de aceitar quem ainda está na faculdade, ou FDE.
  if (reg === 'exterior' && !(nivel === 'estágio' || nivel === 'júnior' || fde)) return null;
  return { nivel, regiao: reg, fde };
}

export function anosPedidos(txt) {
  for (const m of txt.matchAll(/(\d{1,2})\s*(?:\+|-|–|to|a|ou mais)?\s*(?:\d{1,2})?\s*\+?\s*(?:or more |full )?(?:years?|yrs?|anos)/gi)) {
    const n = +m[1], perto = txt.slice(Math.max(0, m.index - 60), m.index + 130);
    if (n >= 1 && n <= 15 && /experi|professional|working|building|desenvolv|industry/i.test(perto)) return n;
  }
  return null;
}

// Lê a descrição para achar o nível quando o título não diz, e anota avisos objetivos.
export function classificar(v, tri) {
  const d = v.descricao || '', avisos = [], anos = anosPedidos(v.requisitos || d);
  let nivel = tri.nivel;
  if (nivel === 'não informado' && anos !== null) nivel = anos <= 1 ? 'júnior' : anos <= 5 ? 'pleno' : 'sênior';
  if (nivel === 'sênior' && !tri.fde) return null;   // forward deployed aparece em qualquer nível
  if (anos !== null && nivel !== 'estágio') avisos.push(`pede ${anos}+ ano(s)`);
  if (/affirmative|afirmativa|priorit[aá]ria|exclusiv[ao]|disabilit|defici[eê]ncia|\bpwd\b|\bpcd\b|women in tech/i.test(v.titulo)) avisos.push('vaga afirmativa');
  if (tri.regiao === 'exterior') avisos.push(/(not|unable to|cannot|can't|don't|do not)[^.]{0,50}sponsor/i.test(d) ? 'não patrocina visto' : 'pode exigir visto');
  if (/security clearance|u\.?s\.? citizen|\bitar\b|u\.s\. person/i.test(d)) avisos.push('exige cidadania ou clearance dos EUA');
  return { nivel, avisos };
}
