import { $, S, agir, el, link, recado } from './nucleo.js';
const F = {
  itamar: ['Na Prática, 2023', 'https://napratica.org.br/noticias/processo-seletivo-google'], alice: ['Ifal Arapiraca', 'https://www2.ifal.edu.br/campus/arapiraca/noticias/graduanda-de-sistemas-de-informacao-conquista-vaga-disputada-de-estagio-em-empresa-multinacional-de-tecnologia'], bonilha: ['Blog do crbonilha, 2019', 'https://crbonilha.com/p/6-update-pessoal/'],
  pronto: ['interviewing.io, 2020', 'https://interviewing.io/blog/how-know-ready-interview-faang'], sorte: ['interviewing.io', 'https://interviewing.io/blog/after-a-lot-more-data-technical-interview-performance-really-is-kind-of-arbitrary'], ashby: ['Ashby, 2026', 'https://www.ashbyhq.com/talent-trends-report/reports/startup-hiring'], fed: ['Fed de St. Louis, 2017', 'https://www.stlouisfed.org/on-the-economy/2017/november/how-quickly-people-apply-jobs'],
  google: ['Google Careers', 'https://support.google.com/googlecareers/answer/6095391?hl=en'], amazon: ['Amazon Jobs', 'https://amazon.jobs/content/en/how-we-hire/university/sde-oa'], meta: ['Meta Careers', 'https://www.metacareers.com/hiring-process/'], ms: ['Microsoft Careers', 'https://careers.microsoft.com/v2/global/en/hiring-tips/interview-tips.html'], fde: ['Aced, 2026', 'https://www.aced.io/blog/forward-deployed-engineer-interview-the-definitive-2026-guide-fde'], oai: ['The Forward Deployed', 'https://www.theforwarddeployed.io/interviews/openai']
};
const fonte = (...k) => el('p', 'fonte', k.length > 1 ? 'Fontes: ' : 'Fonte: ', ...k.flatMap((x, i) => [i ? '; ' : '', link(...F[x])]));
const p = (...x) => el('p', '', ...x), ul = (...x) => el('ul', 'topicos', ...x.map(t => el('li', '', t)));
const PASSOS = [
  ['Antes de aplicar', [['cv1', 'Currículo de uma página, em inglês, com resultados concretos em cada item'], ['cv2', 'Uma segunda versão voltada para outro tipo de vaga, para comparar as duas'], ['proj', 'Dois projetos que você sabe explicar a fundo: problema, decisão, erro e resultado'], ['linkedin', 'LinkedIn e GitHub contando a mesma história do currículo'], ['avisos', 'Avisos do radar ligados para as empresas que você mais quer']]],
  ['Para o teste e a parte técnica', [['ed', 'Estruturas de dados e algoritmos clássicos em dia'], ['tempo', 'Problemas resolvidos com tempo contado, no formato do teste'], ['voz', 'Treino de resolver falando o raciocínio em voz alta'], ['ia', 'Prática de revisar e corrigir código feito com IA'], ['sim5', 'Cinco entrevistas simuladas com outra pessoa']]],
  ['Para a parte comportamental', [['hist', 'Seis histórias suas escritas: situação, tarefa, ação, resultado e aprendizado'], ['porque', 'Resposta pronta para “por que essa empresa” e “por que essa vaga”'], ['perg', 'Três perguntas boas para fazer ao entrevistador']]]
];
const EMPRESAS = [
  ['Google', ['Aceita até 3 candidaturas a cada 30 dias. Escolha bem: o radar conta para você.', 'Para tentar a mesma vaga de novo, é preciso esperar 90 dias.', 'O próprio Google diz que quem tenta de novo em vagas técnicas vai melhor depois de somar 12 a 18 meses de experiência.', 'Um brasileiro contratado relatou uma entrevista técnica online e mais cinco técnicas depois. É um relato de 2019, o formato pode ter mudado.'], ['google', 'bonilha']],
  ['Amazon', ['O teste online do estágio leva cerca de 90 minutos: 70 de código, 15 de estilo de trabalho e 5 de pesquisa final.', 'Existe um teste de prática oficial. Faça antes.', 'Não use a tecla de captura de tela: a sessão é encerrada. Evite copiar e colar.', 'Termine a pesquisa do final. Sem ela, o resultado atrasa.', 'Os princípios de liderança também são avaliados. Ligue cada história sua a um deles.'], ['amazon', 'alice']],
  ['Meta', ['Aceita um único currículo por pessoa, então use um que sirva para todas as vagas que você quer lá.', 'Muitas entrevistas já incluem um assistente de IA no próprio ambiente, e espera-se que você use. Ferramentas de fora são proibidas.', 'Há uma sessão de prática no perfil do candidato. Treine ler, corrigir e ampliar código existente.'], ['meta']],
  ['Microsoft', ['Comece fazendo perguntas e dizendo o que está supondo. Depois explique o caminho.', 'Recomenda o formato STAR(R): situação, tarefa, ação, resultado e reflexão.', 'Travou? Pergunte. Eles dizem que não esperam que você saiba tudo.'], ['ms']],
  ['Forward deployed engineer', ['Além de código, avaliam como você lida com cliente e com problema mal definido.', 'A etapa mais difícil costuma ser o caso aberto: esclareça o objetivo, divida o problema, proponha um plano e fale dos riscos.', 'Relatos sobre a OpenAI citam uma tarefa para casa de cerca de 5 horas. A empresa não publica o processo.', 'Muitas dessas vagas pedem anos de experiência. Confira os requisitos antes de gastar energia.'], ['fde', 'oai']]
];
let montado = false;
export function desenharGuia() {
  const alvo = $('guia-corpo');
  if (!montado) {
    montado = true;
    alvo.append(
      el('section', 'prosa', el('h2', '', 'É só questão de tentar muitas vezes?'),
        p('Em parte. Quem passou tentou bastante, mas corrigiu alguma coisa no caminho. Volume sem correção repete o mesmo erro.'),
        p(el('strong', '', 'Itamar Filho'), ' se candidatou a mais de 300 empresas e ouviu muitos nãos. Aí procurou quem já tinha chegado lá, entendeu o que estava errado na candidatura e mudou. Depois passou no Google dos EUA, no Google de Belo Horizonte e na Meta de Londres, todos como estágio.'), fonte('itamar'),
        p(el('strong', '', 'Alice Costa'), ' estudava Sistemas de Informação no interior de Alagoas e se inscreveu no estágio da Amazon para ganhar prática de entrevista. Fez um questionário, duas entrevistas técnicas e passou. O conselho dela: estudar o material que a própria empresa manda.'), fonte('alice')),
      el('section', 'prosa', el('h2', '', 'O que os números mostram'),
        el('h3', '', 'A maior peneira vem antes da entrevista'), p('Em startups, são cerca de 300 candidaturas recebidas e 18 pessoas entrevistadas para cada contratação técnica. Big techs não publicam esse número, mas espere algo pelo menos tão disputado. Por isso vale medir qual currículo passa.'), fonte('ashby'),
        el('h3', '', 'Aplicar cedo ajuda a ser visto'), p('Num estudo grande com vagas dos EUA, 41% das candidaturas chegaram nas primeiras 48 horas. O estudo mostra quando as pessoas aplicam, não prova que quem aplica antes passa mais.'), fonte('fed'),
        el('h3', '', 'Prática de entrevista faz diferença'), p('Entre pessoas parecidas, quem já tinha feito 5 entrevistas técnicas ou mais tinha chance estimada de 81% de passar na primeira etapa da Amazon, contra 65% de quem fez de 1 a 4. Na Meta, 71% contra 40%. São usuários de uma plataforma paga de treino, quase todos com experiência. Use como direção, não como promessa.'), fonte('pronto'),
        el('h3', '', 'Um “não” diz pouco sobre você'), p('Só cerca de 1 em cada 5 pessoas teve desempenho estável de uma entrevista para outra. Os mesmos candidatos foram bem num dia e mal no outro. Dois ou três “nãos” na mesma etapa já são um padrão. Um só, não.'), fonte('sorte')),
      el('section', 'prosa', el('h2', '', 'Uma rotina que dá para manter'), p('Esta parte é sugestão minha, montada a partir do que está acima.'),
        ul('Todo dia: veja as vagas novas e aplique no mesmo dia nas que combinam com você.', 'Toda semana: de 5 a 10 candidaturas bem escolhidas, uma tentativa de indicação e um simulado.', 'Depois de cada resposta: marque “Passei” ou “Não passei” e anote o que caiu enquanto lembra.', 'A cada 20 ou 30 candidaturas: abra Métricas, veja onde você para e mude uma coisa só.')),
      el('section', 'prosa', el('h2', '', 'Preparação'), el('div', '', ...PASSOS.map(([t, L]) => el('fieldset', '', el('legend', '', t), ...L.map(([k, x]) => { const c = el('input'); c.type = 'checkbox'; c.dataset.guia = k; c.onchange = async () => { c.disabled = true; try { await agir({ acao: 'guia', item: k, feito: c.checked }); } catch (e) { c.checked = !c.checked; recado(e.message); } finally { c.disabled = false; } }; return el('label', 'marcar', c, el('span', '', x)); }))))),
      el('section', 'prosa', el('h2', '', 'Empresa por empresa'), ...EMPRESAS.map(([n, L, f]) => el('details', 'dobra', el('summary', '', n), ul(...L), fonte(...f)))));
  }
  for (const c of alvo.querySelectorAll('[data-guia]')) c.checked = !!S.P.guia[c.dataset.guia];
}
