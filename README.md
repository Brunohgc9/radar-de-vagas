# Radar de vagas

Procura vagas de tecnologia (estágio, júnior, pleno e Forward Deployed Engineer) nas páginas oficiais de carreira de quase 100 empresas.

- `radar.mjs` coleta com o navegador [Obscura](https://github.com/h4ckf0r0day/obscura) e grava `dados/vagas.json`.
- `config.json` lista as empresas. `filtro.mjs` decide o que entra.
- O GitHub Actions roda a busca a cada 10 minutos e envia a lista ao site, provando a identidade por OIDC.
- `site/` é o app instalável, com login, hospedado na Vercel. A lista fica em armazenamento privado.
