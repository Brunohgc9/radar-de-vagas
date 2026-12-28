import { conferirSenha, cookie, cookieVazio, corpo, definirSenha, json, mesmaOrigem } from './_comum.js';
let falhas = 0, bloqueio = 0;   // freio simples por instância, somado ao custo do scrypt
export async function POST(req) {
  if (!mesmaOrigem(req)) return json({ erro: 'Origem não permitida.' }, 403);
  if (Date.now() < bloqueio) return json({ erro: 'Muitas tentativas. Espere alguns minutos.' }, 429);
  let c; try { c = await corpo(req); } catch { return json({ erro: 'Pedido inválido.' }, 400); }
  const senha = typeof c?.senha === 'string' ? c.senha : '';
  if (c?.codigo !== undefined && (senha.length < 12 || senha.length > 200)) return json({ erro: 'Use uma senha com pelo menos 12 caracteres.' }, 400);
  const dono = c?.codigo !== undefined ? await definirSenha(c.codigo, senha) : await conferirSenha(senha.slice(0, 200));
  if (!dono) {
    if (++falhas >= 8) { bloqueio = Date.now() + 5 * 60e3; falhas = 0; }
    await new Promise(r => setTimeout(r, 800));
    return json({ erro: c?.codigo !== undefined ? 'Código de ativação incorreto.' : 'Senha incorreta.' }, 401);
  }
  falhas = 0;
  return json({ ok: true }, 200, { 'Set-Cookie': cookie(dono) });
}
export const DELETE = req => mesmaOrigem(req) ? json({ ok: true }, 200, { 'Set-Cookie': cookieVazio }) : json({}, 403);
