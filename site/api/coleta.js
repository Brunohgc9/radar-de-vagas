// Entrada exclusiva da rotina do GitHub Actions deste repositório, provada por token OIDC (sem segredo guardado).
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { gravar, json, ler } from './_comum.js';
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
  return json(await ler('vagas.json') ?? { vagas: {}, fontes: {} });
}
export async function PUT(req) {
  if (!await autorizado(req)) return json({}, 401);
  const { banco, alertas } = await req.json();
  if (!banco?.vagas || !Array.isArray(alertas)) return json({ erro: 'formato' }, 400);
  await gravar('vagas.json', banco);
  const itens = alertas.length > 4 ? [...alertas.slice(0, 3), { titulo: `Mais ${alertas.length - 3} vagas novas`, texto: 'Abra o radar para ver todas.', url: '/' }] : alertas;
  return json(await avisar(itens));
}
