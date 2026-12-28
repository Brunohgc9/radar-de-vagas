// Entrada exclusiva da rotina do GitHub Actions deste repositório, provada por token OIDC (sem segredo guardado).
import { gunzipSync } from 'node:zlib';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { alterar, json, ler } from './_comum.js';
import { avisar } from './_push.js';
const REPO = 'Brunohgc9/radar-de-vagas', chaves = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
async function autorizado(req) {
  try {
    const { payload: p } = await jwtVerify((req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), chaves, { issuer: 'https://token.actions.githubusercontent.com', audience: 'radar-de-vagas', algorithms: ['RS256'] });
    return p.repository === REPO && p.ref === 'refs/heads/main' && p.workflow_ref === `${REPO}/.github/workflows/buscar.yml@refs/heads/main`;
  } catch { return false; }
}
export async function GET(req) {
  if (!await autorizado(req)) return json({}, 401);
  const { detalhes, ...banco } = await ler('vagas.json') ?? { vagas: {}, fontes: {} };
  if (!detalhes) for (const v of Object.values(banco.vagas)) v.det = false;
  return json(banco);
}
export async function PUT(req) {
  if (!await autorizado(req)) return json({}, 401);
  let c; try { c = JSON.parse(gunzipSync(Buffer.from(await req.arrayBuffer()), { maxOutputLength: 30e6 })); } catch { return json({ erro: 'formato' }, 400); }
  const { banco, alertas, detalhes = {} } = c;
  if (!banco?.vagas || !Array.isArray(alertas)) return json({ erro: 'formato' }, 400);
  // As descrições ficam só no site; a rotina manda apenas as que faltam.
  await alterar('vagas.json', {}, s => {
    const antigos = s.detalhes ?? {}; for (const k in s) delete s[k];
    Object.assign(s, banco, { detalhes: Object.fromEntries(Object.keys(banco.vagas).flatMap(k => { const d = detalhes[k] ?? antigos[k]; return d ? [[k, d]] : []; })) });
  });
  return json(await avisar(alertas));
}
