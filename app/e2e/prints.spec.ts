// Gera os prints do manual (docs/manual/img/): um por passo, recortado só no trecho que importa,
// com o botão do passo destacado. Usa os dados fictícios num navegador limpo, no tamanho de celular.
// O relógio fica parado num domingo de encontro, para os prints não mudarem com a data.
// Nome de cada print: <artigo>-<número>.jpg. Rodar: npm run prints
import { test, type Locator, type Page } from '@playwright/test';

type Perfil = { tipo: string; grupo?: string; ministerio?: string };
const SECRETARIA_CRISMA: Perfil = { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' };
const COORD_GOFF: Perfil = { tipo: 'coord_geral', grupo: 'goff' };
// Caminho a partir de app/, onde o comando roda.
const PASTA = '../docs/manual/img/';
const DIA = new Date('2026-12-06T09:30:00-03:00'); // domingo com encontro nos dados fictícios
const VESPERA = new Date('2026-12-05T20:00:00-03:00'); // os dados fictícios nascem na véspera: a chamada do domingo fica por fazer
const ALTURA_MAXIMA = 600;
const FOTO_INVENTADA = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="400"><rect width="320" height="400" fill="#9aabbd"/><circle cx="160" cy="150" r="70" fill="#fff"/><rect x="60" y="240" width="200" height="200" rx="90" fill="#fff"/></svg>';

/** Espera a tela terminar de carregar (dados, fontes e imagens). */
async function pronta(page: Page) {
  await page.waitForFunction(() => !document.querySelector('.carregando, .carregando-inicial') && document.fonts.status === 'loaded', null, { timeout: 120_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
}

/** Abre uma rota do app já com o perfil escolhido (carrega a página do zero: o app lê o perfil ao abrir). */
async function abrir(page: Page, rota: string, perfil: Perfil = SECRETARIA_CRISMA) {
  await page.evaluate((p) => localStorage.setItem('fanuel.perfil', JSON.stringify(p)), perfil);
  await page.goto('about:blank');
  await page.goto(`/#${rota}`);
  await pronta(page);
}

/** Contorno amarelo no que a pessoa deve tocar. */
async function destacar(...alvos: Locator[]) {
  for (const a of alvos) {
    await a.first().evaluate((el: HTMLElement) => {
      el.dataset.destaque = '1';
      el.style.outline = '3px solid #E8A317';
      el.style.outlineOffset = '3px';
    });
  }
}

/** Esconde o aviso de "Desfazer", que cobre o recorte. */
const semAviso = (page: Page) => page.evaluate(() => document.querySelectorAll<HTMLElement>('.aviso-flutuante').forEach((el) => { el.style.display = 'none'; }));

/** O cartão (ou formulário) mais próximo que contém um texto. */
function cartaoCom(page: Page, texto: string | RegExp) {
  return page.getByText(texto).first().locator('xpath=ancestor-or-self::*[contains(concat(" ", @class, " "), " cartao ") or self::form or self::section][1]');
}

/** Tira o print do trecho que vai de `partes[0]` até a última parte, na largura toda da tela. */
async function recorte(page: Page, nome: string, ...partes: Locator[]) {
  await recortar(page, nome, partes, ALTURA_MAXIMA);
}

/** Igual a recorte(), com outra altura máxima (para um formulário comprido que precisa caber inteiro). */
async function recortar(page: Page, nome: string, partes: Locator[], alturaMaxima: number) {
  await pronta(page);
  const caixas = [];
  for (const p of partes) {
    await p.first().scrollIntoViewIfNeeded();
    caixas.push(await p.first().evaluate((el) => { const r = el.getBoundingClientRect(); return { y: r.top + window.scrollY, fim: r.bottom + window.scrollY }; }));
  }
  const y = Math.max(0, Math.min(...caixas.map((c) => c.y)) - 14);
  const fim = Math.max(...caixas.map((c) => c.fim)) + 14;
  const largura = await page.evaluate(() => document.documentElement.clientWidth);
  await page.screenshot({ path: `${PASTA}${nome}.jpg`, type: 'jpeg', quality: 82, fullPage: true, clip: { x: 0, y, width: largura, height: Math.min(fim - y, alturaMaxima) } });
  await page.evaluate(() => document.querySelectorAll<HTMLElement>('[data-destaque]').forEach((el) => { el.style.outline = ''; el.style.outlineOffset = ''; delete el.dataset.destaque; }));
}

test('prints do manual', async ({ page }) => {
  await page.clock.install({ time: VESPERA });
  // Nos prints: aviso de demonstração fechado, sem a barra de baixo e com o topo parado (não cobre o recorte).
  await page.addInitScript(() => {
    sessionStorage.setItem('fanuel.avisoDemoFechado', '1');
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = '.app-inferior { display: none !important; } .app-so-celular, .chamada__rodape, .carometro__indice, .equipe__barra { position: static !important; box-shadow: none !important; } * { transition: none !important; animation: none !important; caret-color: transparent !important; }';
      document.head.appendChild(s);
    });
  });
  await page.goto('/'); // primeira visita: o app carrega os dados fictícios
  await pronta(page);
  await page.clock.setSystemTime(DIA);

  // ---------- Como encontrar uma pessoa ----------
  await abrir(page, '/g/crisma/pessoas');
  const busca = page.getByLabel('Buscar pelo nome');
  await page.getByRole('button', { name: 'Buscar e filtrar' }).click();
  await busca.fill('rebeca');
  await destacar(busca);
  await recorte(page, 'encontrar-uma-pessoa-1', cartaoCom(page, 'Buscar pelo nome'), page.locator('.lista-pessoas li').nth(2));
  await busca.fill('');
  await recorte(page, 'encontrar-uma-pessoa-2', cartaoCom(page, 'Buscar pelo nome'));
  await page.locator('.lista-pessoas a').first().click();
  await recorte(page, 'encontrar-uma-pessoa-3', page.locator('.ficha-topo'), page.locator('.ficha-caminhada h2'));

  // ---------- Como cadastrar ou editar uma ficha ----------
  await abrir(page, '/g/crisma/pessoas');
  await destacar(page.getByRole('link', { name: 'Nova pessoa' }));
  await recorte(page, 'cadastrar-ou-editar-ficha-1', page.getByRole('heading', { name: 'Participantes', level: 1 }), page.getByRole('link', { name: 'Nova pessoa' }));
  await abrir(page, '/g/crisma/pessoas/nova');
  await page.getByLabel('Nome completo').first().fill('Lívia Andrade Rocha');
  await page.getByLabel('Como gosta de ser chamado').fill('Lili');
  await page.getByLabel('Data de nascimento').first().fill('2011-05-17');
  await page.getByLabel('Celular').first().fill('(31) 98765-1122');
  await recorte(page, 'cadastrar-ou-editar-ficha-2', page.getByLabel('Nome completo').first().locator('xpath=ancestor::*[contains(@class,"cartao")][1]').locator('xpath=./*[1]'), page.getByLabel('Celular').first());
  // A miniatura do Drive é trocada por um desenho: os prints não usam foto de ninguém.
  await page.route('https://drive.google.com/thumbnail**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: FOTO_INVENTADA }));
  const foto = page.getByLabel('Link da foto no Drive');
  await foto.fill('https://drive.google.com/file/d/codigoFicticioDoDrive123/view');
  await destacar(foto);
  await recorte(page, 'cadastrar-ou-editar-ficha-4', foto.locator('xpath=ancestor::fieldset[1]'));
  await page.getByRole('button', { name: 'Cadastrar pessoa' }).click();
  await page.locator('.ficha-topo img').waitFor();
  await recorte(page, 'cadastrar-ou-editar-ficha-3', page.locator('.ficha-topo'));
  await page.getByRole('button', { name: 'Ajustar foto' }).click();
  await page.locator('.ajuste-foto img').waitFor();
  await pronta(page);
  await page.locator('.ajuste-foto').screenshot({ path: `${PASTA}ver-o-carometro-3.jpg`, type: 'jpeg', quality: 82 });
  await page.getByRole('button', { name: 'Cancelar' }).click();

  // ---------- Como conferir repetidas e irmãos ----------
  await abrir(page, '/g/crisma/pessoas');
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await destacar(page.getByRole('link', { name: 'Repetidas e irmãos' }));
  await recorte(page, 'repetidas-e-irmaos-1', page.getByRole('heading', { name: 'Participantes', level: 1 }), page.getByRole('link', { name: 'Repetidas e irmãos' }));
  await abrir(page, '/g/crisma/pessoas/conferir');
  const familia = page.getByRole('button', { name: 'Confirmar irmãos' }).first();
  await destacar(familia);
  await recorte(page, 'repetidas-e-irmaos-2', page.getByText(/^Irmãos \(/), familia);

  // ---------- Como marcar que alguém saiu ----------
  await abrir(page, '/g/crisma/pessoas');
  await page.locator('.lista-pessoas a').nth(3).click();
  await pronta(page);
  // Marcar que saiu fica na parte "Crisma 2026" da ficha, que abre com um toque.
  const secao = page.locator('details.ficha-secao', { hasText: 'Crisma 2026' });
  if (!(await secao.evaluate((d) => (d as HTMLDetailsElement).open))) await secao.locator('summary').click();
  const marcar = page.getByRole('button', { name: 'Marcar que saiu' }).first();
  await destacar(secao.locator('summary'), marcar);
  await recorte(page, 'marcar-que-saiu-1', secao.locator('summary'), marcar);
  await marcar.click();
  await page.getByLabel('Motivo (opcional)').selectOption({ index: 2 });
  const confirmar = page.locator('form').getByRole('button', { name: 'Marcar que saiu' });
  await destacar(confirmar);
  await recorte(page, 'marcar-que-saiu-2', cartaoCom(page, 'Dia em que saiu'));
  await confirmar.click();
  await pronta(page);
  const voltar = page.getByRole('button', { name: 'Voltar para a turma' });
  await recorte(page, 'marcar-que-saiu-3', secao.locator('summary'), voltar.locator('xpath=../..'));
  await voltar.click();

  // ---------- Como ver o carômetro ----------
  await abrir(page, '/g/crisma/pessoas?ver=fotos');
  await page.getByRole('button', { name: 'Buscar e filtrar' }).click();
  await recorte(page, 'ver-o-carometro-1', page.locator('.filtros-caixa__barra'), cartaoCom(page, 'Separar fotos por'));
  await recorte(page, 'ver-o-carometro-2', page.locator('.carometro__indice'), page.locator('.carometro__cartao').nth(5));

  // ---------- Como conectar uma planilha ----------
  await abrir(page, '/dados/crisma/planilhas');
  await recorte(page, 'conectar-planilha-1', cartaoCom(page, 'Ligar o Google neste aparelho'));

  // ---------- Como importar o histórico ----------
  await abrir(page, '/dados/crisma/historico');
  await recorte(page, 'importar-historico-1', cartaoCom(page, 'Ano das planilhas'));
  await recorte(page, 'importar-historico-2', page.locator('fieldset.repetida__opcoes'));

  // ---------- Como fazer a chamada ----------
  await abrir(page, '/g/crisma');
  const fazer = page.getByRole('button', { name: 'Fazer chamada' });
  await destacar(fazer);
  await recorte(page, 'fazer-a-chamada-1', cartaoCom(page, 'Fazer chamada'));
  await fazer.click();
  await pronta(page);
  const casa = page.locator('.chamada__divisao').nth(1);
  await casa.click();
  await pronta(page);
  await destacar(casa);
  await recorte(page, 'fazer-a-chamada-2', page.locator('.chamada__divisoes'), page.locator('.chamada__progresso'));
  const linhas = page.locator('.chamada__lista > li');
  const marcarFalta = linhas.nth(1).getByRole('button', { name: /: sem marcar$/ });
  await marcarFalta.click();
  await destacar(linhas.nth(1).getByRole('button', { name: /: Falta$/ }));
  await recorte(page, 'fazer-a-chamada-3', linhas.nth(0), linhas.nth(2));
  await linhas.nth(3).locator('.chamada__pessoa').click();
  await recorte(page, 'fazer-a-chamada-4', linhas.nth(3));
  await linhas.nth(3).locator('.chamada__pessoa').click();
  const salvar = page.getByRole('button', { name: 'Salvar chamada' });
  await destacar(salvar);
  await recorte(page, 'fazer-a-chamada-5', page.locator('.chamada__rodape'));
  await salvar.click();
  await pronta(page);
  await recorte(page, 'fazer-a-chamada-6', page.locator('.chamada__divisoes'), page.locator('.chamada__progresso'));

  // ---------- Como acompanhar as faltas ----------
  await abrir(page, '/g/crisma/chamada/faltas');
  const faixa = page.locator('.faixas__item').nth(1);
  await faixa.click();
  await pronta(page);
  await recorte(page, 'acompanhar-faltas-1', page.locator('.faixas'));
  const pessoa = page.locator('.faltas__linha').first();
  await pessoa.click();
  await pronta(page);
  const registrar = page.getByRole('button', { name: 'Registrar contato' });
  await destacar(registrar);
  await recorte(page, 'acompanhar-faltas-2', pessoa, registrar);
  await registrar.click();
  await page.locator('.faltas__form .opcoes__item').first().click();
  await destacar(page.getByRole('button', { name: 'Salvar contato' }));
  await recortar(page, 'acompanhar-faltas-3', [page.locator('.faltas__form')], 760);

  // ---------- Como distribuir os crismandos entre a secretaria ----------
  // Nos dados fictícios ninguém foi distribuído: divide a primeira casa entre 3 servos.
  await abrir(page, '/g/crisma/chamada/faltas/distribuir');
  const casaCruz = page.locator('section.cartao').filter({ has: page.locator('.opcoes') }).first();
  const nomes = (await casaCruz.locator('.opcoes__item').allInnerTexts()).slice(0, 3).map((n) => n.trim());
  for (const n of nomes) await casaCruz.getByRole('button', { name: n, exact: true }).click();
  const dividir = casaCruz.getByRole('button', { name: /^Dividir/ });
  await destacar(dividir);
  await recorte(page, 'distribuir-crismandos-1', casaCruz);
  await dividir.click();
  await pronta(page);
  await semAviso(page);
  await recorte(page, 'distribuir-crismandos-2', casaCruz);

  // ---------- Como ver o painel ----------
  await abrir(page, '/g/crisma/painel');
  await recorte(page, 'ver-o-painel-1', page.getByRole('button', { name: 'Fechar painel' }), cartaoCom(page, 'Meninas e meninos'));
  await page.getByRole('button', { name: 'Presença', exact: true }).click();
  // Pelo nome do cartão: logo após o toque, a seção Turma (com o gráfico de Idade) ainda pode estar na tela.
  const presenca = page.getByRole('region', { name: 'Presença por encontro' });
  await presenca.locator('.colunas-g__col').nth(4).click();
  await recorte(page, 'ver-o-painel-2', presenca);
  const tabela = presenca.locator('details.grafico__tabela');
  await tabela.locator('summary').click();
  await recorte(page, 'ver-o-painel-3', tabela);
  await tabela.locator('summary').click();
  const faltam = page.locator('details', { hasText: 'Ver quem falta' }).first();
  await faltam.locator('summary').click();
  await recorte(page, 'ver-o-painel-4', cartaoCom(page, 'Presença nos retiros'));

  // ---------- Como conferir as inscrições ----------
  await abrir(page, '/g/crisma/inscricoes');
  const regra = page.locator('[aria-label="Regra de idade"]');
  await page.getByRole('button', { name: 'Mudar a regra de idade' }).click();
  await page.getByLabel('Idade mínima').fill('15');
  await destacar(page.getByRole('button', { name: 'Salvar regra' }));
  await recortar(page, 'conferir-inscricoes-1', [regra], 700);
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await recortar(page, 'conferir-inscricoes-2', [page.locator('.faixas'), page.locator('.lista-servos > li').nth(3)], 700);
  const comCpf = page.locator('.lista-servos__linha', { hasText: 'O CPF não existe' });
  await comCpf.click();
  await destacar(page.getByRole('button', { name: 'Corrigir dados' }), page.getByRole('button', { name: 'Aceitar como exceção' }));
  await recortar(page, 'conferir-inscricoes-3', [comCpf, page.locator('.lista-servos__detalhe')], 760);
  await comCpf.click();
  const repetida = page.locator('.lista-servos__linha', { hasText: 'respondeu mais de uma vez' });
  await repetida.click();
  const parecida = page.locator('.lista-servos__linha', { hasText: 'mas com dados diferentes' });
  await parecida.click();
  await destacar(page.getByRole('button', { name: 'É a mesma pessoa' }), page.getByRole('button', { name: 'São pessoas diferentes' }));
  await recortar(page, 'conferir-inscricoes-4', [page.locator('.inscricoes__comparar')], 900);
  await page.locator('.faixas').getByRole('button', { name: /^Convidar/ }).click();
  await destacar(page.getByRole('button', { name: /^Marcar convite enviado/ }));
  await recortar(page, 'conferir-inscricoes-5', [page.locator('.faixas'), page.locator('.inscricoes__convite').first()], 700);

  // ---------- Como usar a lista de espera ----------
  await abrir(page, '/g/crisma/inscricoes');
  await page.locator('.faixas').getByRole('button', { name: /^Lista de espera/ }).click();
  await recortar(page, 'lista-de-espera-1', [page.locator('.faixas'), page.locator('.lista-servos > li').nth(3)], 800);
  const proxima = page.locator('.lista-servos__linha', { hasText: 'Pietro Exemplo Sales' });
  await proxima.click();
  await destacar(page.getByRole('link', { name: 'WhatsApp do responsável' }), page.getByRole('link', { name: 'WhatsApp do participante' }), page.getByRole('button', { name: 'Marcar que chamei' }));
  await recortar(page, 'lista-de-espera-2', [proxima, page.locator('.lista-servos__detalhe')], 700);
  await page.getByRole('button', { name: 'Ajustes da lista' }).click();
  await destacar(page.getByRole('button', { name: 'Salvar', exact: true }));
  await recortar(page, 'lista-de-espera-3', [page.locator('form[aria-label="Ajustes da lista de espera"]')], 900);

  // ---------- Como montar as salinhas ----------
  await abrir(page, '/g/crisma/inscricoes/salinhas');
  const salinha = page.getByRole('list', { name: 'Salinhas' }).locator('.salinhas__item').first();
  await salinha.locator('.salinhas__cabecalho').click();
  await destacar(salinha.locator('.salinhas__cabecalho'), salinha.getByLabel(/^Adicionar catequista/));
  await recorte(page, 'montar-salinhas-1', salinha.locator('.salinhas__cabecalho'), salinha.getByLabel(/^Adicionar apoio/));
  await salinha.locator('.salinhas__cabecalho').click();
  const divisao = page.getByRole('list', { name: 'Divisão' }).locator('.salinhas__cabecalho').first();
  const abrirDivisao = async () => { if (await divisao.getAttribute('aria-expanded') === 'false') await divisao.click(); };
  await abrirDivisao();
  await page.getByRole('button', { name: 'Definir tamanhos e mais velhos' }).click();
  await recortar(page, 'montar-salinhas-2', [page.getByText('Tamanho das salinhas'), page.locator('.salinhas__ajustes')], 860);
  await page.getByRole('button', { name: 'Fechar tamanhos' }).click();
  await page.getByRole('button', { name: /com observação$/ }).click();
  await destacar(page.locator('.salinhas__resposta button').first());
  await recorte(page, 'montar-salinhas-3', page.locator('.salinhas__observacoes > li').first());
  await page.getByRole('button', { name: 'Salinhas', exact: true }).last().click();
  await page.getByRole('button', { name: 'Novo grupinho' }).click();
  await page.getByRole('button', { name: 'Separar em duplas' }).click();
  for (const nome of ['ana', 'bento', 'laura', 'heitor']) {
    await page.getByLabel('Quem faz parte').fill(nome);
    await page.getByRole('button', { name: /^Incluir / }).first().click();
  }
  await destacar(page.getByRole('button', { name: 'Salvar grupinho' }));
  await recortar(page, 'montar-salinhas-4', [page.getByText('Grupinhos', { exact: true }), page.locator('form[aria-label="Novo grupinho"]')], 900);
  await page.getByRole('button', { name: 'Salvar grupinho' }).click();
  await pronta(page);
  const dividirDeNovo = page.getByRole('button', { name: 'Dividir de novo' });
  await dividirDeNovo.click();
  await page.locator('.aviso-flutuante', { hasText: 'de salinha' }).waitFor(); // a divisão terminou
  await page.getByRole('button', { name: 'Colocar quem falta' }).waitFor({ state: 'detached' }); // e a tela já mostra todos com salinha
  await page.locator('.aviso-flutuante').getByRole('button', { name: 'Fechar aviso' }).click();
  await abrirDivisao(); // com todos divididos, ela se fecha
  await destacar(dividirDeNovo);
  await recorte(page, 'montar-salinhas-5', page.getByText('Equilibrar na divisão'), dividirDeNovo.locator('xpath=../..'));
  await page.getByLabel('Trocar alguém de salinha').fill('rebeca');
  const lugar = page.getByLabel(/^Salinha de Rebeca/).first();
  const daqui = await lugar.inputValue();
  const outra = await lugar.locator('option').evaluateAll((os, atual) => (os as HTMLOptionElement[]).map((o) => o.value).find((v) => v !== atual)!, daqui);
  await lugar.selectOption(outra);
  await destacar(page.getByRole('button', { name: /^Trocar com / }));
  await recortar(page, 'montar-salinhas-6', [page.getByText('Trocar alguém de salinha'), page.locator('.salinhas__troca')], 760);

  // ---------- Como levar os dados para outro aparelho ----------
  await abrir(page, '/dados');
  await destacar(page.getByRole('button', { name: 'Exportar tudo' }));
  await recorte(page, 'levar-dados-para-outro-aparelho-1', cartaoCom(page, 'Cópia do app'));

  // Por último: abre o ano de 2027 neste navegador, o que muda o ano mostrado nas outras telas.
  // ---------- Como montar o ano novo ----------
  // Núcleo abre 2027 e põe um servo novo na Persê.
  await abrir(page, '/nucleo', { tipo: 'coord_geral_fanuel' });
  const comecar = page.getByRole('button', { name: 'Começar', exact: true });
  await destacar(comecar);
  await recorte(page, 'montar-o-ano-1', page.locator('.fnl-aviso', { hasText: 'Planejar 2027' }));
  await comecar.click();
  await pronta(page);
  await recorte(page, 'montar-o-ano-2', page.locator('.montar__grupos'));
  await page.getByRole('button', { name: /^Novos: líderes de célula/ }).click();
  await page.getByRole('button', { name: /^Serviram no ano passado/ }).click();
  const circulo = page.locator('.montar__linha').first().getByRole('button', { name: /^Pôr na equipe de Persê/ });
  await destacar(circulo);
  await recorte(page, 'montar-o-ano-3', page.locator('.montar__linha').nth(0), page.locator('.montar__linha').nth(1));
  await circulo.click();
  await pronta(page);
  // o aviso de "Desfazer" cobriria o botão do próximo print
  await page.locator('.aviso-flutuante').getByRole('button', { name: 'Fechar aviso' }).click();
  const finalizadas = page.getByRole('button', { name: 'Equipes finalizadas' });
  await destacar(finalizadas);
  await recorte(page, 'montar-o-ano-4', finalizadas);

  // ---------- Como usar os filtros ----------
  // 2027 já está aberto: os prontos olham 2026. "Serviram nos dois retiros da Persê" e depois "Só em um" também.
  await abrir(page, '/nucleo/filtros', { tipo: 'coord_geral_fanuel' });
  const pronto = page.getByRole('button', { name: /^Serviram nos dois retiros da Persê/ });
  await destacar(pronto);
  await recorte(page, 'usar-os-filtros-1', page.getByRole('heading', { name: 'Prontos' }), page.locator('.filtros-prontos li').nth(3));
  await pronto.click();
  const umSo = page.locator('.montador__quantos label', { hasText: 'Só em um' });
  await umSo.click();
  await destacar(umSo);
  await recorte(page, 'usar-os-filtros-2', page.locator('.montador'));
  await recorte(page, 'usar-os-filtros-3', page.locator('.filtros-resultado .resultado-topo'), page.locator('.filtros-resultado .lista-servos li').nth(2));
  await page.getByRole('button', { name: 'Adicionar condição' }).click();
  await page.getByRole('button', { name: 'Pelo menos uma' }).click();
  await destacar(page.getByRole('button', { name: 'Pelo menos uma' }));
  await recortar(page, 'usar-os-filtros-4', [page.locator('.montador__modo'), page.locator('.montador__linha').nth(1)], 900);
  await page.getByLabel(/Salvar como filtro novo/).fill('Persê ou Goff em 2026');
  await destacar(page.getByRole('button', { name: 'Salvar filtro' }));
  await recorte(page, 'usar-os-filtros-5', page.locator('.montador__salvar'));

  // ---------- Como montar a equipe e os ministérios do ano ----------
  // Goff traz a equipe de 2026, adiciona uma pessoa sem ministério e distribui.
  await abrir(page, '/g/goff/equipe', COORD_GOFF);
  const trazer = page.getByRole('button', { name: /^Trazer a equipe de 2026/ }).last();
  await destacar(trazer);
  await recorte(page, 'montar-a-equipe-1', page.locator('.fnl-vazio'));
  await trazer.click();
  await pronta(page);
  const confirmarTrazer = page.getByRole('button', { name: /^Trazer \d+ pessoas? para 2027/ });
  await destacar(confirmarTrazer);
  await recorte(page, 'montar-a-equipe-2', page.getByRole('heading', { name: 'Trazer a equipe de 2026' }), page.locator('.equipe__lista li').nth(3));
  await confirmarTrazer.click();
  await pronta(page);
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await page.getByLabel('Buscar pelo nome').fill('mar');
  await page.waitForTimeout(800);
  await page.locator('[aria-label="Pessoas encontradas"] input').first().check();
  await page.locator('[aria-label="Pessoas encontradas"] input').nth(1).check();
  await destacar(page.getByRole('button', { name: 'Adicionar à equipe' }));
  await recortar(page, 'montar-a-equipe-3', [page.getByLabel('Buscar pelo nome'), page.getByRole('button', { name: 'Adicionar à equipe' })], 900);
  await page.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await pronta(page);
  const semMinisterio = page.locator('section[aria-label="Sem ministério"]');
  await semMinisterio.locator('input[type=checkbox]').first().check();
  await semMinisterio.locator('input[type=checkbox]').nth(1).check();
  await semAviso(page);
  await destacar(page.getByLabel('Mudar de ministério'));
  await recorte(page, 'montar-a-equipe-4', page.locator('.equipe__barra'), semMinisterio);
  await page.getByRole('button', { name: 'Limpar escolha' }).click();
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('button', { name: 'Ministérios do grupo' }).click();
  await page.getByRole('button', { name: 'Mais opções: Braço' }).click();
  await semAviso(page);
  await destacar(page.getByRole('button', { name: 'Mais opções: Braço' }));
  await recorte(page, 'montar-a-equipe-5', page.getByRole('heading', { name: 'Ministérios em uso' }), page.locator('.equipe__opcoes'));

  // ---------- Como usar o cronograma ----------
  await abrir(page, '/g/goff/cronograma', COORD_GOFF);
  await page.getByLabel('Ano', { exact: true }).selectOption('2026');
  await pronta(page);
  const datas = page.locator('.lista-servos li');
  await destacar(page.locator('.cronograma__proxima'));
  await recorte(page, 'usar-o-cronograma-1', page.locator('.cronograma__proxima'), datas.nth(1));
  await datas.first().getByRole('button').click();
  await page.getByLabel('Tema (opcional)').fill('A oração na rotina');
  await page.getByLabel('Quem vai conduzir (opcional)').fill('João Exemplo');
  await destacar(page.getByRole('button', { name: 'Salvar data' }));
  await recortar(page, 'usar-o-cronograma-2', [page.locator('form').filter({ has: page.getByRole('button', { name: 'Salvar data' }) })], 760);
  await page.getByRole('button', { name: 'Não vai ter encontro' }).click();
  await destacar(page.getByRole('button', { name: 'Salvar data' }));
  await recorte(page, 'usar-o-cronograma-3', page.locator('form').filter({ has: page.getByRole('button', { name: 'Salvar data' }) }));

  // ---------- Como ver quem vai a um retiro ----------
  await page.clock.setSystemTime(new Date('2026-07-10T09:30:00-03:00')); // entre os dois retiros da Crisma
  await abrir(page, '/g/crisma/retiros');
  await page.getByLabel('Ano', { exact: true }).selectOption('2026');
  await pronta(page);
  await destacar(page.locator('.retiros__cartao').last());
  await recorte(page, 'ver-um-retiro-1', page.getByRole('heading', { name: 'Retiros', level: 1 }), page.locator('.retiros__cartoes'));
  await page.locator('.retiros__cartao').last().click();
  await pronta(page);
  const inscrito = page.locator('.retiros__pessoas > li').filter({ hasText: 'alergia, restrição ou remédio' }).first();
  await inscrito.getByRole('button').first().click();
  await destacar(inscrito.getByRole('link', { name: /^WhatsApp do responsável/ }));
  await recorte(page, 'ver-um-retiro-2', inscrito);
  await page.getByRole('button', { name: /^Sem inscrição/ }).click();
  const falta = page.locator('.retiros__pessoas > li').first();
  await falta.getByRole('button').first().click();
  await destacar(page.locator('.chave-vista'), falta.getByRole('link', { name: /^WhatsApp do responsável/ }));
  await recorte(page, 'ver-um-retiro-3', page.locator('.chave-vista'), falta);

  // ---------- Como montar a equipe do retiro ----------
  const parteEquipe = page.locator('.retiros__partes button').filter({ hasText: 'Equipe' });
  await parteEquipe.click();
  const naEquipe = page.locator('.retiros__funcao');
  await destacar(parteEquipe, page.getByRole('button', { name: 'Adicionar', exact: true }));
  await recorte(page, 'montar-equipe-do-retiro-1', page.locator('main h1'), naEquipe.nth(3));
  await naEquipe.filter({ hasText: 'Limpeza' }).click();
  await page.locator('.retiros__abrir').first().click();
  await recorte(page, 'montar-equipe-do-retiro-4', naEquipe.filter({ hasText: 'Limpeza' }), page.getByRole('button', { name: 'Tirar da equipe' }));
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await pronta(page);
  await naEquipe.first().click();
  await page.locator('.equipe__escolha input').first().uncheck();
  const adicionar = page.getByRole('button', { name: /^Adicionar \d+ pessoa/ });
  await destacar(adicionar);
  await recortar(page, 'montar-equipe-do-retiro-2', [page.locator('main h1'), adicionar], 900);
  await page.getByRole('button', { name: 'Convidado' }).click();
  await page.getByLabel('Buscar pelo nome').fill('rebeca');
  await page.locator('.equipe__escolha input').first().check();
  await page.getByLabel('Cozinha').check();
  await destacar(page.getByRole('button', { name: 'Adicionar à equipe' }));
  await recortar(page, 'montar-equipe-do-retiro-3', [page.locator('main h1'), page.getByRole('button', { name: /Criar ficha/ })], 900);
  // Escolher os pais de família
  await abrir(page, '/g/crisma/retiros', { tipo: 'coord_geral', grupo: 'crisma' });
  await page.locator('.retiros__cartao').last().click();
  await pronta(page);
  await parteEquipe.click();
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('button', { name: 'Escolher pais de família' }).click();
  await pronta(page);
  await page.getByLabel('Buscar pelo nome').fill('ana');
  const salvarPais = page.getByRole('button', { name: 'Salvar', exact: true });
  await destacar(page.locator('.equipe__escolha input').first(), salvarPais);
  await recortar(page, 'montar-equipe-do-retiro-5', [page.getByRole('heading', { name: 'Pais de família', level: 1 }), page.locator('.equipe__linha').nth(4)], 700);

  // ---------- Como ver quem vai a um retiro: adicionar um retiro ----------
  await abrir(page, '/g/crisma/retiros', { tipo: 'coord_geral', grupo: 'crisma' });
  await page.getByRole('button', { name: 'Adicionar retiro' }).click();
  const formulario = page.locator('form');
  await page.getByLabel('Dia', { exact: true }).fill('2026-11-13');
  await page.getByLabel('Último dia (opcional)').fill('2026-11-15');
  await destacar(formulario.getByRole('button', { name: 'Adicionar', exact: true }));
  await recorte(page, 'ver-um-retiro-4', formulario);

  // ---------- Como montar as famílias do retiro ----------
  const parteFamilias = page.locator('.retiros__partes button').filter({ hasText: 'Famílias' });
  await abrir(page, '/g/crisma/retiros', { tipo: 'coord_geral', grupo: 'crisma' });
  await page.locator('.retiros__cartao').last().click();
  await pronta(page);
  await parteFamilias.click();
  await page.getByRole('button', { name: 'Montar famílias' }).click();
  await pronta(page);
  await page.getByLabel('Nomes das famílias (opcional)').fill('Sabedoria\nConselho\nFortaleza\nCiência');
  const sortear = page.getByRole('button', { name: 'Sortear famílias' });
  await destacar(sortear);
  await recortar(page, 'montar-familias-do-retiro-1', [page.getByRole('heading', { name: 'Montar famílias', level: 1 }), sortear], 1100);
  await page.evaluate(() => { Math.random = () => 0.5; }); // o mesmo sorteio toda vez
  await sortear.click();
  await pronta(page);
  await semAviso(page);
  await page.locator('.lista-servos__linha').first().click();
  await recorte(page, 'montar-familias-do-retiro-2', page.locator('.pessoas-contagem'), page.locator('.lista-servos__detalhe'));
  await abrir(page, '/g/perse/retiros', { tipo: 'coord_geral', grupo: 'perse' });
  await page.locator('.retiros__cartao').filter({ hasText: '2º semestre' }).click();
  await pronta(page);
  await parteFamilias.click();
  await page.getByRole('button', { name: 'Montar famílias' }).click();
  await pronta(page);
  await page.getByLabel('Idades em cada família').selectOption('intervalo');
  await destacar(page.getByLabel('Idades em cada família'), page.getByRole('button', { name: 'Adicionar intervalo' }));
  await recortar(page, 'montar-familias-do-retiro-3', [page.getByRole('heading', { name: 'Montar famílias', level: 1 }), page.getByRole('button', { name: 'Adicionar intervalo' })], 700);

  // ---------- Como montar as escalas do retiro ----------
  await abrir(page, '/g/crisma/retiros', { tipo: 'coord_geral', grupo: 'crisma' });
  await page.locator('.retiros__cartao').last().click();
  await pronta(page);
  await page.locator('.retiros__partes button').filter({ hasText: 'Escalas' }).click();
  await page.getByRole('button', { name: 'Montar escalas' }).click();
  await pronta(page);
  const linhaDaLimpeza = page.locator('.lista-servos__linha').filter({ hasText: 'Limpeza' });
  await recorte(page, 'montar-escalas-do-retiro-1', page.getByRole('heading', { name: 'Escalas deste retiro' }), page.getByRole('button', { name: 'Adicionar escala' }));
  await linhaDaLimpeza.click();
  await pronta(page);
  await recorte(page, 'montar-escalas-do-retiro-2', page.getByRole('heading', { name: 'Lugares' }), page.getByLabel('Quem').nth(1));
  await page.getByRole('button', { name: 'Pronto' }).click();
  await page.locator('#banho-0').selectOption('Almoço');
  await page.locator('#banho-1').selectOption('Café da manhã');
  await destacar(page.locator('#banho-0'), page.locator('#banho-1'));
  await recorte(page, 'montar-escalas-do-retiro-3', cartaoCom(page, 'Em que refeição ele acontece?'));
  await page.evaluate(() => { Math.random = () => 0.5; });
  await page.getByRole('button', { name: 'Montar escalas' }).click();
  await page.getByText('Baixar PDF').waitFor();
  await semAviso(page);
  await linhaDaLimpeza.click();
  await page.locator('.retiros__abrir').first().click();
  await destacar(page.locator('.escalas__trocas select'));
  await recorte(page, 'montar-escalas-do-retiro-4', page.locator('.pessoas-contagem'), page.locator('.escalas__trocas'));
  await page.getByRole('button', { name: 'Por pessoa', exact: true }).click();
  await page.locator('.lista-servos__linha').filter({ hasNotText: 'Sem escala' }).first().click();
  await recorte(page, 'montar-escalas-do-retiro-5', page.locator('.pessoas-contagem'), page.locator('.lista-servos__detalhe'));

  // ---------- Como usar as vagas e a lista de espera do retiro ----------
  await abrir(page, '/g/perse/retiros', { tipo: 'coord_geral', grupo: 'perse' });
  await page.locator('.retiros__cartao').filter({ hasText: 'férias' }).click();
  await pronta(page);
  await recorte(page, 'lista-de-espera-do-retiro-4', page.locator('.retiros__voltou').locator('xpath=ancestor::*[contains(@class,"fnl-aviso ")][1]'));
  await page.getByRole('button', { name: /^Lista de espera/ }).click();
  await page.getByRole('button', { name: 'Vagas e mensagens' }).click();
  await page.getByLabel('Link do formulário de inscrição').fill('https://forms.gle/exemplo');
  await recortar(page, 'lista-de-espera-do-retiro-1', [page.getByRole('button', { name: 'Vagas e mensagens' }), page.getByText('Vai na mensagem de quem você chamar.')], 700);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await pronta(page);
  await recortar(page, 'lista-de-espera-do-retiro-2', [page.locator('.inscricoes__espera-topo'), page.locator('.inscricoes__fila').nth(1).locator('li').first()], 800);
  await page.locator('.inscricoes__fila .lista-servos__linha').first().click();
  await destacar(page.locator('.inscricoes__acoes a').first(), page.getByRole('button', { name: 'Marcar que chamei' }));
  await recorte(page, 'lista-de-espera-do-retiro-3', page.locator('.inscricoes__fila li').first());

  // ---------- Como fazer o credenciamento do retiro ----------
  await abrir(page, '/g/perse/retiros', { tipo: 'coord_geral', grupo: 'perse' });
  await page.locator('.retiros__cartao').filter({ hasText: '2º semestre' }).click();
  await pronta(page);
  await page.locator('.retiros__partes button').filter({ hasText: 'Famílias' }).click();
  await page.getByRole('button', { name: 'Montar famílias' }).click();
  await pronta(page);
  await page.getByRole('button', { name: 'Sortear famílias' }).click();
  await pronta(page);
  await page.locator('.retiros__partes button').filter({ hasText: 'Credenciamento' }).click();
  await pronta(page);
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('button', { name: 'Configurar as mesas' }).click();
  await pronta(page);
  await recortar(page, 'fazer-credenciamento-do-retiro-1', [page.getByRole('heading', { name: 'Mesas do credenciamento', level: 1 }), page.getByRole('button', { name: 'Salvar mesas' })], 1100);
  await page.getByRole('button', { name: 'Salvar mesas' }).click();
  await pronta(page);
  const naMesa = page.locator('.cred__pessoa');
  await naMesa.nth(3).locator('.lista-servos__linha').click();
  await naMesa.nth(3).getByLabel('Falta a autorização').check();
  await page.getByLabel('Observação').fill('sai domingo às 12h');
  await destacar(naMesa.nth(3).locator('label').filter({ hasText: 'Falta a autorização' }), page.getByLabel('Observação'));
  await semAviso(page);
  await recorte(page, 'fazer-credenciamento-do-retiro-2', naMesa.nth(3));
  await naMesa.nth(3).locator('.lista-servos__linha').click();
  await naMesa.nth(0).getByRole('button', { name: /^Chegou/ }).click();
  await naMesa.nth(1).getByRole('button', { name: /^Vai direto/ }).click();
  await naMesa.nth(1).getByRole('button', { name: 'Sábado' }).click();
  await naMesa.nth(2).getByRole('button', { name: /^Cancelou/ }).click();
  await pronta(page);
  await recortar(page, 'fazer-credenciamento-do-retiro-3', [page.locator('.cred__topo'), naMesa.nth(3)], 1100);

  // ---------- Como organizar os ônibus e os carros do retiro ----------
  await abrir(page, '/g/crisma/retiros', { tipo: 'coord_geral', grupo: 'crisma' });
  await page.locator('.retiros__cartao').last().click();
  await pronta(page);
  await page.locator('.retiros__partes button').filter({ hasText: 'Equipe' }).click();
  await page.getByRole('button', { name: 'Mais opções' }).click();
  await page.getByRole('button', { name: 'Transporte da equipe' }).click();
  await pronta(page);
  await page.locator('.cred__situacao').filter({ hasText: 'Vão de carro' }).click();
  await page.locator('.lista-servos__linha').first().click();
  await destacar(page.locator('#transporte-ida'));
  await recortar(page, 'organizar-onibus-e-carros-do-retiro-1', [page.locator('.cred__situacoes'), page.locator('.lista-servos__detalhe')], 900);
  await page.getByRole('button', { name: 'Carros', exact: true }).click();
  await page.locator('.lista-servos__linha').first().click();
  await destacar(page.getByLabel('Colocar no carro'));
  await recorte(page, 'organizar-onibus-e-carros-do-retiro-2', page.locator('.tela .apoio').first(), page.locator('.lista-servos'));
  await page.getByRole('button', { name: 'Equipe', exact: true }).click();
  await page.locator('.retiros__partes button').filter({ hasText: 'Credenciamento' }).click();
  await pronta(page);
  await destacar(page.locator('.cred__onibus'));
  await recorte(page, 'organizar-onibus-e-carros-do-retiro-3', page.locator('.cred__topo'));
  await page.locator('.cred__onibus').click();
  await pronta(page);
  await page.locator('.lista-servos__linha').first().click();
  await page.getByLabel('Ou escreva quantos entraram').fill('38');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await pronta(page);
  await page.locator('.lista-servos__linha').first().click();
  await destacar(page.getByRole('button', { name: 'Entrou um no ônibus 1', exact: true }), page.getByRole('button', { name: 'O ônibus 1 saiu', exact: true }));
  await recorte(page, 'organizar-onibus-e-carros-do-retiro-4', page.locator('.cred__topo'), page.locator('.lista-servos > li').nth(1));
});
