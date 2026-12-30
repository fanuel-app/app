# Roadmap: Sistema Fanuel

> Plano aprovado em 28/11/2026. Mudanças de rumo viram ADR em `docs/tecnica/adr/` e são refletidas aqui.

## Contexto

O Fanuel tem várias frentes: Persê, Crisma, Goff, Master, Inter, Acorda, e as Células dentro da Crisma, do Goff e do Master. Cada uma tem coordenação e equipe de servos, que mudam todo ano. Hoje os dados chegam por Google Forms e ficam espalhados em planilhas que pouca gente sabe manter. Com o crescimento (centenas de pessoas por encontro, até 750 por retiro), cruzar informações virou um problema.

O objetivo é um sistema único, amigável para quem não é técnico e fácil de estender com regras próprias de cada grupo. Ele será entregue em versões pequenas. O projeto começa do zero.

**Decisões já tomadas com a usuária**
- **Protótipo primeiro, sem login e sem servidor.** As contas, o login e o banco compartilhado vêm na fase B, que não depende do coordenador geral ([ADR-0018](tecnica/adr/0018-supabase-em-conta-pessoal.md)).
- **Login individual** (Google como principal e código por e-mail como alternativa), com papel definido por grupo e por ano. Entra na fase de produção.
- **Forms continuam.** Os dados entram por **importação guiada** de planilha/CSV. Automação via Apps Script fica para depois.
- **Offline:** consulta sem internet e edição online. Edição offline fica para o final.
- **Primeiros focos:** Crisma (primeira entrada de dados reais) e Equipes de servos.
- **Células** são um *ministério* dentro das equipes da Crisma, do Goff e do Master, com particularidades. Quem coordena as células é coordenação de ministério, não coordenação geral.
- **Fotos não ficam no Supabase.** Ficam no Drive. O carômetro é uma página do app que mostra as miniaturas; hoje, pelo login de quem abre, e na virada, pela pasta aberta por link ([ADR-0008](tecnica/adr/0008-carometro-como-pagina-do-app.md)).
- **Tudo transferível.** O Supabase da fase B é criado numa conta pessoal (2026-12-30, [ADR-0018](tecnica/adr/0018-supabase-em-conta-pessoal.md)), dentro de uma organização que pode passar para outra conta com as mesmas permissões.
- **Painéis e análises** fazem parte do escopo.
- **Gestão de usuários e permissões** fica na área das coordenações.
- **Vocabulário:** não se usa "admin". O nível mais alto é o **Núcleo**: todas as coordenações gerais dos grupos mais o coordenador geral do Fanuel.
- **Saúde técnica** (banco, backup, estabilidade) fica num painel separado, para quem mantém o sistema.
- A infra do documento de planejamento continua valendo na fase de produção (Supabase Free sa-east-1, PWA no GitHub Pages, cópia local, migrations, backup em repositório privado), com os ajustes da seção 2.

---

## 0. Na prática: o que é e como as pessoas acessam

- **O que é, tecnicamente:** um **aplicativo web instalável** (PWA). Abre pelo navegador, mas pode ser "instalado" e vira um ícone na área de trabalho do Windows ou na tela inicial do celular. Depois de instalado, abre como um programa, em janela própria e sem barra de endereço.
- **Como acessa:** **por um link.** O endereço gratuito é <https://fanuel-app.github.io/app/>. Opcionalmente, mais tarde, um domínio próprio, como `app.fanuel.com.br`. O domínio `.com.br` custa por ano, então seria o único custo, e é opcional.
- **Ninguém acessa o GitHub.** O GitHub é só onde o código fica guardado e de onde o site é servido. Os usuários nunca veem o GitHub nem precisam de conta lá. O repositório ser público quer dizer que **o código** é visível, não os dados.
- **Primeiro uso:**
  - **No protótipo:** abrir o link e usar. Os dados ficam naquele computador.
  - **Na produção:** abrir o link, clicar em "Entrar com Google" e já cair na tela do seu grupo com o seu papel.
  - **Em ambos:** o app sugere "Instalar" no Chrome/Edge. No iPhone, o caminho é Compartilhar → "Adicionar à Tela de Início", com um mini tutorial dentro do app.
- **Atualizações:** quando sai uma versão nova, o app mostra "Nova versão disponível, toque para atualizar". Ninguém reinstala nada.
- **Nome:** **FanuApp**, na aba do navegador, no ícone e nos textos. "Fanuel" é o conjunto dos grupos.

---

## 1. Princípios do produto (valem para todas as versões)

1. **Fale como o grupo fala.** Use "Ficha da pessoa", "Chamada", "Retiro", "Equipe", "Ministério". Nunca "registro", "entidade" ou "sincronizar banco".
2. **A ficha da pessoa é o centro.** Uma ficha única reúne dados, retiros que a pessoa fez, onde serviu e em qual ministério, presença e célula.
3. **Visões prontas em vez de planilha crua.** Filtros salvos com nome, por exemplo "Crismandos com 3+ faltas".
4. **Desfazer em vez de "tem certeza?".** A exclusão é soft delete, com botão "Desfazer" e lixeira.
5. **Uma ação principal por tela**, com pouca informação à vista e botões pequenos, mas fáceis de tocar. No celular, o foco é chamada, busca e cadastro rápido.
6. **Regras por grupo são configuração, não código duplicado.** A configuração de cada grupo liga ou desliga módulos e regras.
7. **Permissão mora no banco (RLS),** não na tela. Isso vale a partir da fase de produção.

---

## 2. Estratégia em fases

```
FASE A: PROTÓTIPO (sem login, sem servidor)   →  encerrada em 2026-12-30
FASE B: PRODUÇÃO (contas, login, banco)       →  uso real: Crisma, equipes e retiros
FASE C: EXPANSÃO (demais módulos)
```

### 2.1 Como o protótipo funciona sem login e sem servidor

- O app é publicado no GitHub Pages (só o código) e **todos os dados ficam no navegador do computador que está usando** (IndexedDB).
- Isso permite **importar as planilhas reais da Crisma para a demonstração sem que os dados saiam do computador.** Nada vai para servidor nem para o repositório público.
- Um aviso fixo informa: "Modo demonstração: os dados estão só neste computador".
- Também há um botão "Carregar dados fictícios", para demonstrar sem dados reais.
- Um seletor **"Ver como: Núcleo / Coordenação geral do grupo / Secretaria"** simula os dois ambientes e as permissões, para mostrar como cada perfil vai enxergar o sistema.
- Limitação: no protótipo, cada computador tem a sua cópia. **Não há compartilhamento entre aparelhos.** O botão "Exportar/Importar tudo" permite passar os dados de um computador a outro para a demonstração.

### 2.2 Como evitar retrabalho na passagem para a produção

- **Camada de dados com "adaptadores".** As telas nunca falam direto com o armazenamento. Elas usam um módulo `dados/` com uma interface única. No protótipo, o adaptador é **local**. Na produção, entra o adaptador **Supabase** (cópia local + sincronização), e as telas não mudam.
- **Banco dentro do navegador (decidido em 2026-11-28, [ADR-0003](tecnica/adr/0003-pglite-no-navegador.md)): PGlite**, um Postgres que roda no próprio aparelho.
  - **Vantagem:** é o mesmo tipo de banco do Supabase, então as **mesmas migrations SQL** servem nos dois.
  - **Custo:** o primeiro acesso baixa cerca de 11,6 MB, e a biblioteca ainda está em versões 0.x.
- O modelo de dados (seção 4) já é desenhado pensando no Postgres: UUID gerado no cliente, `updated_at`, `deleted_at`.

### 2.3 Login (fase B), em resumo

- **Por que o e-mail é um ponto de atenção:**
  - O login individual exige que o sistema confirme que a pessoa é dona do e-mail.
  - O serviço de e-mail embutido no Supabase é só para testes. Ele envia poucos e-mails por hora e, pelo que sei, só para a equipe do projeto. **A confirmar.**
  - Por isso ele não dá conta de convidar dezenas de servos.
- **Proposta:**
  1. **"Entrar com Google"** como principal. Não envia e-mail e exige um projeto gratuito no Google Cloud, criado na fase B.
  2. **Código por e-mail** enviado por um Gmail dedicado ao sistema, como alternativa, depois da virada ([ADR-0019](tecnica/adr/0019-fase-b-em-etapas-e-primeira-virada.md)). O limite diário é de algumas centenas de envios. **Número a confirmar.**
- Só entra quem está na equipe e teve o pedido de acesso liberado pela coordenação.

### 2.4 Fotos e carômetro

- **Nenhuma imagem no Supabase.** O banco guarda só o **ID do arquivo no Drive**, um texto curto.
- **Onde ficam as fotos:** numa pasta do Drive. Na virada, ela passa a **"qualquer pessoa com o link", só para ver**, e o link da pasta não é divulgado ([ADR-0008](tecnica/adr/0008-carometro-como-pagina-do-app.md), atualização de 2026-12-30). Até lá, só vê a foto quem tem acesso à pasta.
- **Como entram:** o Form com upload já salva a foto no Drive. Na importação, o app extrai o ID a partir do link que vem na planilha.
- **Carômetro (decidido em 2026-12-03, [ADR-0008](tecnica/adr/0008-carometro-como-pagina-do-app.md)):** uma página do app, por grupo e ano, separada por casa, salinha ou célula, com busca e impressão. As fotos são miniaturas do Drive carregadas pelo login do Google do navegador: quem não tem acesso à pasta vê a inicial. Sem Apps Script.
- **A validar:** Safari do iPhone, Chrome do Android e Edge. No Chrome do computador, a prova de conceito com fotos fictícias carregou 750 cartões em 2,5 s.

### 2.5 Contas: transferíveis desde o início

- **Regra:** tudo fica dentro de uma organização ou projeto que aceite mais donos, com um segundo Owner desde o início.
- **Decidido em 2026-12-30** ([ADR-0018](tecnica/adr/0018-supabase-em-conta-pessoal.md)): o Supabase da fase B é criado numa **conta pessoal**, sem depender do coordenador geral.
- **Passo a passo:** [dar e tirar acesso](operacao/dar-e-tirar-acesso.md) e [passar o Supabase para outra conta](operacao/mudar-supabase-de-conta.md).

| Serviço | Quando e como criar | Como passar para o Fanuel |
|---|---|---|
| GitHub | **Já na fase A**, uma **Organization** gratuita, com os repositórios dentro dela. **Feito:** `fanuel-app` | Convidar a conta Fanuel como **Owner** |
| Supabase | Fase B, numa conta pessoal: uma **Organization "Fanuel"** com 2 projetos (produção e testes) | Convidar o novo dono como **Owner** (nada se move) |
| Google Cloud (login Google) | Fase B, por quem cuida do sistema | Adicionar o novo dono como **Owner** no IAM |
| Gmail de envio | Fase B, uma conta **dedicada ao sistema** | Trocar a senha e a recuperação para as do Fanuel |
| Drive (fotos, modelos de Forms) | Pastas na conta dedicada ou em Drive compartilhado | Transferir a propriedade. **A confirmar no momento** |
| Núcleo / manutenção técnica no app | O papel vem do banco e aceita várias pessoas | Incluir a pessoa ou a conta Fanuel no Núcleo ou na manutenção técnica |

- **Atenção ao limite do Supabase:** são 2 projetos gratuitos por pessoa, somando todas as organizações em que ela é Owner ou Admin. Os nossos 2 ocupam a cota de cada Owner.
- **Documento `docs/operacao/contas-e-acessos.md`:** inventário das contas e um **checklist de transferência**. Nenhuma senha no repositório.

### 2.6 Consentimento LGPD e padronização dos Forms (entregável paralelo, começa já)

- **Modelos de Form por tipo:** inscrição em grupo, inscrição em retiro, ação do Acorda, cadastro de servo. Todos usam os mesmos nomes de campo, o que deixa a importação automática.
  - **Feito (2026-12-03):** a importação começa por "Que formulário é este?" (grupo, retiro ou servos) e existe o **modelo de formulário de retiro**, o mesmo para todos os grupos ([ADR-0009](tecnica/adr/0009-tipos-de-formulario-e-historico.md), manual `modelo-formulario-retiro.md`). Faltam os modelos de servos e do Acorda. **Plano futuro:** um modelo de perguntas para todo tipo de planilha que entra no app; o que já existe e as perguntas do carro dos servos estão em [modelos de formulário](tecnica/modelos-de-formulario.md).
  - **Histórico:** os dados antigos (Crisma 2025 e 2026) entram uma vez, em modelos fixos, por **Importar histórico**. Depois, só planilhas de formulário.
- **Bloco de consentimento**, com sugestão de texto:
  - finalidade;
  - dados coletados e quem acessa;
  - tempo de guarda;
  - contato para correção ou exclusão.
- **Menores de 18:** dados e consentimento do responsável.
- **Uso de imagem:** pergunta **separada e opcional**.
- Os textos são sugestões. **Recomendo revisão jurídica** (assessoria da paróquia ou arquidiocese).

---

## 3. Stack e estrutura do repositório

- **Frontend:** React + TypeScript + Vite, `vite-plugin-pwa`.
  - **Rotas:** `react-router-dom` com hash, por causa do Pages ([ADR-0004](tecnica/adr/0004-interface-sem-framework-de-css.md)).
  - **Dados:** PGlite no navegador ([ADR-0003](tecnica/adr/0003-pglite-no-navegador.md)). As telas buscam pela interface `RepositorioDados`, sem biblioteca de consultas.
  - **Formulários:** React puro + Zod (o mesmo schema valida o formulário e a importação).
  - **Planilhas:** só pelo link do Google ([ADR-0014](tecnica/adr/0014-planilhas-so-pelo-link.md)); o app não lê arquivos.
  - **Datas e gráficos:** código próprio (`core/datas.ts`, `design-system/graficos.tsx`).
- **UI / design system:** CSS próprio com **design tokens** (CSS variables) e componentes React em `design-system/componentes.tsx`, sem Tailwind nem shadcn/ui. O catálogo é o artefato **Design System Fanuel** ([ADR-0004](tecnica/adr/0004-interface-sem-framework-de-css.md)).
- **Backend (fase B):** Supabase (Postgres + Auth + RLS), migrations com a Supabase CLI e tipos gerados.
- **Qualidade:** ESLint, tipos e Vitest (com o SQL de verdade no PGlite), conferidos em todo pull request. O Playwright gera os prints do manual. Ainda não existem: testes de tela dos fluxos críticos com o Playwright, checagem automática de acessibilidade e testes de RLS (fase B).

```
fanuel/
├─ CLAUDE.md                    # convenções do projeto para o Claude
├─ app/
│  ├─ src/
│  │  ├─ design-system/         # tokens, componentes, ícones, gráficos
│  │  ├─ core/
│  │  │  ├─ dados/              # interface única + adaptador local (Supabase na fase B), regras dos grupos (base.ts), dados fictícios
│  │  │  ├─ permissoes/         # o que cada perfil pode; no protótipo, o perfil vem da tela de entrada
│  │  │  ├─ importacao/         # leitura de CSV e XLSX
│  │  │  ├─ google/             # planilhas conectadas
│  │  │  └─ layout/             # moldura e cabeçalho das páginas
│  │  └─ modulos/<modulo>/      # telas (.tsx), regras.ts, testes e README.md
│  └─ e2e/                      # roteiro dos prints
├─ db/migrations/               # SQL (PGlite no protótipo → Supabase na produção)
├─ docs/  {tecnica/ (adr/, dados/), operacao/, manual/, visual/, videos/, acessos/, templates/, glossario.md, roadmap.md, CHANGELOG.md}
├─ .claude/skills/
└─ .github/workflows/           # checagem do PR e publicação; backup e monitoramento na fase B
```

Chegam depois: `db/views/` e `db/tests/` (fase B) e `apps-script/` (C7).

**Padrão de extensão:** um módulo novo leva migration, política de acesso com teste, schema Zod, telas, README do módulo e entrada no manual. Esse padrão vira a skill `nova-funcionalidade`.

---

## 4. Modelo de dados (rascunho, a refinar com o Drive da Crisma)

Toda tabela tem `id uuid`, `created_at`, `updated_at`, `deleted_at` e `updated_by`.

- **pessoas_documentos:** CPF, a chave de cruzamento atual, numa tabela separada com acesso restrito e exibição mascarada.
- **pessoas:** nome, apelido, nascimento, telefone, e-mail, responsável (menores), bairro/região, paróquia, `foto_drive_id`, observações.
- **consentimentos:** pessoa × tipo (`dados`, `imagem`) × data × origem × responsável.
- **grupos:** Persê, Crisma, Goff, Master, Inter, Acorda, com `config` (módulos ativos e regras).
- **anos** (temporadas).
- **ministerios:** catálogo por grupo (secretaria, braço, mídia, decoração, acolhida, animação, música, coordenação, **células**), cada um com um `tipo`.
- **equipe_membros:** pessoa × grupo × ano × ministério × papel (`coord_geral`, `coord_ministerio`, `servo`). As permissões saem daqui.
- **Células (ministério com particularidades):**
  - A tabela `celulas` (região, dia, frequência, endereço) pertence ao ministério Células de um grupo/ano.
  - Quem conduz são servos desse ministério. A coordenação de células é `coord_ministerio`.
  - Os participantes ficam em `celula_membros`.
  - Quem conduz vê só a própria célula. A coordenação de células vê todas as células do grupo.
- **eventos:** `encontro`, `retiro`, `acao`, `celebracao`, `reuniao`, `sem_encontro`, por grupo/ano, com data, local e vagas.
- **participacoes:** pessoa × evento × (`participante` | `servo`), com função e status de inscrição/pagamento.
- **presencas:** pessoa × encontro × (`presente`, `falta`, `justificada`).
- **crisma_matriculas:** pessoa × ano × status (`ativo`, `desistente`, `intercambio`, `crismado`), data de saída e motivo.
- **importacoes:** log de cada importação, com o mapeamento de colunas salvo por formulário.
- **Fase B:**
  - `usuarios` (login ↔ pessoa, flag `manutencao_tecnica`). O Núcleo não é uma flag: sai de `equipe_membros`, com papel `coord_geral` em qualquer grupo no ano atual, ou `coord_geral_fanuel`;
  - `alteracoes` (auditoria dos campos alterados, guardada por 12 meses);
  - `acessos` (1 linha por usuário por dia);
  - `erros_app` (com limite);
  - `sistema_status` (último backup, tamanho do banco).
- **Painéis:** views SQL (`security_invoker`, para respeitar o RLS na produção), por exemplo `vw_presenca_semanal`, `vw_retencao_crisma`, `vw_servos_por_ministerio`.

**Perfis de acesso:**

| Perfil | O que pode |
|---|---|
| **Núcleo** (coordenações gerais de todos os grupos + coordenador geral do Fanuel) | Ver todos os grupos, a ficha completa e os painéis gerais. Gerenciar usuários e permissões de qualquer grupo |
| Coordenação geral do grupo X/ano | Tudo do grupo. Na área "Equipe e acessos", convidar, remover e mudar o papel dos servos do grupo |
| Coordenação de ministério | Ver o grupo e editar o que é do ministério |
| Secretaria do grupo | Pessoas, contatos, importação, retiros e equipe do grupo; na Crisma, chamada e faltas. Servo não tem perfil de acesso (2026-11-29) |
| Manutenção técnica (você + 1 pessoa de confiança) | Painel de saúde técnica. Papel técnico, sem relação com hierarquia do grupo |

A coordenação geral de cada grupo faz parte do Núcleo, então vê os outros grupos. **A confirmar com você:** se alguma coordenação deve ver só o próprio grupo, isso vira configuração.

O histórico completo da pessoa, entre todos os grupos, fica visível só para as coordenações. Os "2 ambientes" saem do papel da pessoa: é o mesmo app, com menu e permissões diferentes.

---

## 5. Versões entregáveis

### Paralelo, desde já: Forms padronizados e textos de consentimento (2.6)

### FASE A: Protótipo (sem login, dados no navegador)

**P0: Fundação**: ✅ entregue em 2026-11-28 (v0.1.0) e no ar desde dezembro de 2026 em <https://fanuel-app.github.io/app/>.
- Organization no GitHub, repositório público, CLAUDE.md, licença e e-mail privado nos commits.
- Teste do PGlite vs Dexie, com decisão registrada em ADR.
- Design system v1:
  - tokens com as cores do Fanuel, tipografia, espaçamento e alvos de toque ≥ 44px;
  - componentes base, KPI e gráficos;
  - catálogo no artefato Design System Fanuel (no lugar do Storybook, [ADR-0004](tecnica/adr/0004-interface-sem-framework-de-css.md)).
- Layout:
  - menu por grupo e seletor de grupo/ano;
  - seletor "Ver como" para simular os perfis: Núcleo, Coordenação e Secretaria;
  - aviso de modo demonstração.
- PWA instalável e deploy automático no Pages.
- Gerador de dados fictícios realistas.
- Docs iniciais e skills iniciais (seção 6).
- **Entregável:** app no ar com dados fictícios e catálogo de componentes.

**P1: Pessoas + importação guiada**: construído em 2026-11-29 e conferido com as planilhas reais. Baixar lista em XLSX ficou pendente. Prints do manual com Playwright em 2026-12-04; testes de tela com Playwright ainda pendentes.
- Lista de pessoas com busca tolerante a acento e erro de digitação, filtros e visões salvas.
- Ficha da pessoa, com cadastro e edição amigáveis no celular.
- **Assistente de importação** em 4 passos:
  1. arquivo;
  2. conferir colunas (o mapeamento fica lembrado);
  3. "parece ser a mesma pessoa?";
  4. confirmar.

  No fim, um relatório e a opção "desfazer importação".
- Exportar para CSV/XLSX e "Exportar/Importar tudo".
- **Entregável:** planilhas reais da Crisma importadas localmente para a demonstração.

**P2: Crisma**: chamada, marcar que saiu, faixas de faltas e painel construídos em 2026-11-29 (Meus crismandos também, mas saiu do app por enquanto em 2026-12-28: o controle fica em Chamada › Faltas); faltam celebração e os demais itens.
- Turma do ano e cronograma de encontros e de catequese.
- **Chamada no celular, por casa** (a divisão é configurável): um toque marca presença, com busca e "marcar todos".
- Status desistente/intercâmbio, com data e motivo.
- Lista "em risco" de faltas, controle do retiro obrigatório e lista de aptos à celebração com marcação de "crismado".
- Responsáveis na ficha. **Registro de contatos com a família** (ligação ou mensagem, quem atendeu, observação). **Modelos de mensagem** que abrem o WhatsApp já preenchidos. Esses itens vêm da análise das planilhas atuais.
- Células da Crisma: distribuição por dia e região, lotação, **pedidos de troca** e resumo automático. Salinhas: encontros de domingo em formato pregação ou salinhas, com catequistas e chamada por salinha. Retiros Kerigma e Jovens Sarados como séries anuais.
- **Pendências por evento** (ex.: envelope da família no retiro): checklist por participante, com lista de atrasados.
- **Casas** (Eucaristia, Juventude, Cruz, Virgem Maria, cada uma com Claro e Escuro) e **"Meus crismandos"**: a carteira de acompanhamento de cada servo da secretaria, com alertas por faixa de faltas (3 seguidas, 5, >5, >10). Ausências incluem atraso e justificada. Os retiros contam como encontro.
- Sacramentos (batismo e primeira eucaristia, certidões) e lista de espera da inscrição.
- **Painel da Crisma (piloto dos dashboards):**
  - presença por semana;
  - funil entraram → ativos → saíram;
  - idade e região;
  - situação do retiro obrigatório.

**P3: Equipes de servos**
- Equipe por grupo/ano com ministérios, incluindo o ministério Células e suas células. **Feito no protótipo (2026-12-09):** aba **Equipe** com a equipe por ministério, criar/renomear/encerrar ministérios, adicionar pessoas, distribuir quem está sem ministério e mudar papel. Faltam as células (lotação, pedidos de troca).
- Coordenadores de ministério (papel na aba Equipe: feito).
- "Copiar equipe do ano passado": feito (**Trazer a equipe de 2026**, com quem a coordenação recomendou pausar desmarcado).
- Histórico de serviço na ficha.
- **Avaliação dos servos** pela coordenação geral do grupo (formulário), alimentando a página "Servos" do Núcleo.
- Tela **"Equipe e acessos"** na área das coordenações: quem tem acesso, com qual papel, e quando entrou pela última vez. No protótipo é simulada; na produção, controla o acesso de verdade.
- Demonstração dos perfis pelo "Ver como".
- **Fase A encerrada em 2026-12-30.** O que ainda não foi construído em P1 a P3 continua anotado acima e não segura a fase B.

### FASE B: Produção

Vem antes de Financeiro e Células (decidido em 2026-12-30, [ADR-0019](tecnica/adr/0019-fase-b-em-etapas-e-primeira-virada.md)). As etapas abaixo substituem as antigas B1 a B3.

**Primeira virada:** Crisma, equipes de servos de todos os grupos e retiros, com as coordenações gerais, a secretaria e a Acolhida.

| Etapa | Só quem cuida do sistema pode fazer | Está pronta quando |
|---|---|---|
| **0. Combinados** | Ok das coordenações para guardar os dados; segundo Owner | Há o ok de cada grupo e o nome do segundo Owner |
| **1. Contas** | Criar o Supabase e o projeto do login no Google | Os dois Owners entram em tudo |
| **2. Banco de testes e quem vê o quê** | Confirmar os perfis; guardar as chaves fora do repositório e do chat | Os testes "consegue / não consegue" passam |
| **3. Entrar com Google** | Ligar o Google no painel do Supabase; testar com duas contas | Quem está na equipe entra com o perfil certo, e quem não está não vê nada |
| **4a. Prova com a chamada** | Testar no celular e no computador | A presença marcada num aparelho aparece no outro |
| **4b. Crisma e equipes** | Fazer as tarefas de sempre no banco de testes | Tudo funciona em dois aparelhos |
| **4c. Retiros** | Idem | Um retiro fictício vai do início ao fim |
| **5. Várias pessoas ao mesmo tempo** | Testar com duas ou três pessoas | Cada uma vê na hora o que a outra marcou |
| **6. Backup** | Criar o repositório privado e guardar os códigos | Uma cópia foi restaurada e os números bateram |
| **7. Ensaio** | Chamar 2 ou 3 servos | Fazem as tarefas sem ajuda, com dados fictícios |
| **8. Virada** | Ligar os 2 passos em todas as contas; trazer o histórico da Crisma, conectar as planilhas de 2027, conferir e liberar os acessos | Os números conferem e houve um encontro de verdade |

**Etapa 1: Contas**
- Supabase Organization com os projetos de produção e testes, e Google Cloud para o login.
- Segundo Owner em cada serviço e [checklist de transferência](operacao/contas-e-acessos.md).

**Etapa 2: Banco de testes e quem vê o quê**
- Migrations aplicadas no Supabase e **RLS por perfil, com testes "consegue / não consegue".**
- O **celular da pessoa** não é dado restrito: aparece para quem vê a ficha, inclusive a Acolhida do grupo. Endereço, CPF, sacramentos e contato dos responsáveis continuam restritos e ficam em tabelas separadas.
- Conta Google ligada à pessoa, pedidos de acesso e histórico de quem liberou e de quem mudou cada papel.
- Só a coordenação geral do Fanuel dá o papel de coordenação geral de um grupo, e o app não deixa tirar a última coordenação geral do Fanuel.
- Retiro sem grupo (`eventos.grupo_id` hoje é obrigatório), para o retiro de servos.

**Etapa 3: Entrar com Google**
- **A equipe dá o acesso.** Só entra quem usa o app: coordenações gerais, secretaria e Acolhida. Os outros servos não precisam de e-mail cadastrado.
- **A pessoa pede acesso:** entra com o Google e vê que o pedido foi enviado. A coordenação escolhe quem é na equipe e toca em **Liberar**. Até lá, a pessoa não vê nada. Ninguém digita e-mail.
- A ligação é feita uma vez. Depois, o perfil acompanha o papel e a equipe do ano.
- O primeiro acesso, da coordenação geral do Fanuel ou de quem cuida do sistema, é configurado direto no banco.
- O localhost e a demonstração continuam sem login, com dados fictícios e "Ver como".

**Etapa 4: Dados compartilhados**
- O adaptador Supabase usa cópia local + atualização automática ("Atualizado há 2 min"), com edição online.
- **A validar na 4a:** ler da cópia local (PGlite) e enviar só o que mudou, sem reescrever cada operação.
- **Aviso de conflito em toda gravação, desde a 4a** (ADR-0011). Ao sair, a cópia do aparelho é apagada.
- Até o servidor ler as planilhas, a leitura fica ligada em um aparelho só.

**Etapa 5: Várias pessoas ao mesmo tempo** (ADR-0011)
- **Supabase Realtime** (assinatura de mudanças no Postgres) só nas telas em que várias pessoas mexem ao mesmo tempo:
  - Equipe (montar a equipe e os ministérios);
  - Chamada;
  - credenciamento do retiro.
- As outras telas continuam com a atualização normal ao abrir ("Atualizado há X min").
- **Presença** (opcional) na Equipe, para mostrar quem está com a tela aberta: "Ana e João estão montando a equipe agora".
- **Aviso de conflito com checagem otimista pelo `updated_at`:**
  - ao salvar, se a linha mudou desde que a pessoa abriu, o app não sobrescreve;
  - em vez disso, mostra em PT-BR simples algo como "Fulana acabou de mudar isso", com a opção de ver a versão nova.
  - O Realtime **mostra** o resultado, mas **não impede** que uma gravação apague a outra. Quem impede é a checagem do `updated_at`.
- Os avisos do Realtime respeitam o RLS. Por isso, os testes "consegue / não consegue" cobrem também o **recebimento de mudanças** (ex.: um servo não recebe mudanças de outro grupo).

**Etapa 6: Backup**
- Backup semanal compactado no repositório privado.
- Medição do tamanho do banco e alerta de backup parado ([limites e rotina](operacao/limites-supabase.md)).
- Auditoria (`alteracoes`) e registro de acessos, para já existir histórico desde a virada.
- Teste de restauração, e ensaio de [cópia para um projeto novo](operacao/mudar-supabase-de-conta.md).

**Etapa 8: Virada**
- **Começa vazia.** O protótipo não tem dados reais, então nada é copiado dele.
- Só depois de tudo testado: trazer o histórico da Crisma (**Trazer histórico**) e conectar as planilhas de 2027 (**Conectar planilha**).
- O que não vem de planilha, como o cronograma, é preenchido no app.
- Primeiro entra a Crisma. Se correr bem, os outros grupos.
- **Entregável da fase B:** Crisma, equipes e retiros usando o sistema de verdade.

**Depois da virada** (ordem sugerida)
1. **Retiro de servos**, no Núcleo. É o primeiro do ano: se o de 2027 vier antes, é organizado fora do app.
2. **Links de convidado:** quem ajuda no credenciamento e quem controla os ônibus (C1).
3. **Planilhas com o app fechado:** a chave do Google sai do navegador e vira segredo de servidor (ADR-0007).
4. **Uso e saúde técnica** (B4, abaixo) e **código por e-mail**, com um Gmail dedicado ao envio.
5. **Financeiro** (C5) e **Células** (C3).

**B4: Uso e movimentação (área das coordenações) + saúde técnica**
- **Na área das coordenações** (cada coordenação vê o próprio grupo; o Núcleo vê todos):
  - **Uso:** acessos por dia/semana, por papel; quem nunca entrou; último acesso.
  - **Movimentação:** últimas alterações (quem, o quê, quando), com filtros; importações; lixeira com opção de restaurar.
- **No painel de saúde técnica** (manutenção técnica):
  - **Ocupação:**
    - tamanho do banco × 500 MB, com projeção;
    - maiores tabelas.
  - **Estabilidade:**
    - último backup;
    - status dos deploys e Actions;
    - erros do app;
    - última atividade (risco de pausa).
    - Realtime: pico de conexões simultâneas × 200 e mensagens do mês × 2 milhões (limites do plano gratuito, ADR-0011).
  - **Tráfego:** **a validar** se o Supabase expõe esse número no plano gratuito. Se não expuser, mostro uma estimativa e um link para o painel do Supabase.
  - Avisos críticos (backup parado, banco perto do limite) aparecem também para o Núcleo.

### FASE C: Expansão
- **C1: Retiros e eventos (todos os grupos)**: a aba "Retiros" já existe no protótipo **para todos os perfis** (lista do ano com data, participantes, servos e intercessão). O que vem a seguir entra nessa aba.
  - inscrições importadas (já existe: importar ou conectar a planilha do retiro, com o modelo de formulário de retiro), vagas e lista de espera;
  - **feito (2026-12-28): página do retiro com Participantes** (inscritos, saúde e, na Crisma, quem falta se inscrever);
  - **próximo passo: pagamento.** Fora do app por enquanto. A coordenação vê grande ganho em conferir os comprovantes anexados, se houver um jeito **sem custo** (a validar). Um comprovante não prova que o dinheiro caiu: isso só o extrato mostra;
  - equipe do retiro e participação da Inter;
  - check-in no celular.
  - **pedidos da coordenação da Crisma (2026-12-28), ainda sem desenho aprovado.** Tocar num retiro abre a página dele, com partes que mudam conforme o perfil:
    - **equipe (feito em 2026-12-28):** coordenação geral, coordenação da secretaria e Acolhida; servos convidados (de fora do grupo) separados por função (cozinha, intercessão, pregação, limpeza e reforço em qualquer ministério); uma pessoa pode ter várias funções; escalas de limpeza e de intercessão;
    - **o que muda entre os grupos** (2026-12-28; a Crisma é construída primeiro, do início ao fim, com tabelas que já sirvam aos outros): famílias, equipe com convidados, pernoite e credenciamento por planilha são iguais em todos. Mudam a quantidade de convidados, as regras e os horários das escalas e o credenciamento (por casa na Crisma, por intervalo de letras nos outros). Nos outros grupos, pode haver **vagas limitadas e lista de espera**;
    - **retiro de servos:** o primeiro do ano, vai ficar no Núcleo, depois da virada da fase B;
    - **famílias (feito em 2026-12-28):** sorteio por idade, com rigidez ajustável ou por intervalos, lista de nomes, divisão inicial dos pais e ajuste à mão; no Kerigma, pelas células;
    - **escalas (feito em 2026-12-30):** limpeza, refeitório, banho, intercessão e as que o retiro criar, em momentos do dia (só a noite tem hora marcada), com pontos e regras próprios de cada retiro; montagem automática, troca à mão, visão por pessoa e PDF;
    - **cronograma do retiro** (adiado em 2026-12-30), com um ou mais dias (o Goff tem um retiro de 4 dias por ano, que começa na quinta à noite);
    - **credenciamento (primeira parte feita em 2026-12-30):** mesas por letra ou por casa, planilha criada no Google Drive, com uma aba por mesa, avisos para a mesa e quem chegou, vai direto ou cancelou. Falta, na **fase B**: o **link para quem ajuda** sem ter perfil (um por retiro, com código curto, só enquanto o credenciamento está aberto, e sem telefone nem saúde) e as 12 pessoas marcando ao mesmo tempo. 
    - **ônibus e carros (primeira parte feita em 2026-12-30):** quantos vão e quantos voltam, contagem na porta de cada ônibus, saída, líderes e carros da equipe, sem lista de passageiros. Falta: ler a **planilha do formulário de carro** (perguntas em [modelos de formulário](tecnica/modelos-de-formulario.md)); as **pulseiras da Persê** (só participantes, na ida: cada mesa tem os seus ônibus, de todas as idades, entregues na ordem até esgotar); e, na **fase B**, o **link de convidado de quem controla os ônibus** (contar quem entra e marcar a saída), em todos os grupos, com vários aparelhos contando juntos;
    - **vagas e lista de espera do retiro (feito, 2026-12-30):** só Persê e GOFF, por enquanto. A espera vem de um formulário separado, que precisa perguntar o gênero. Chama-se por ordem de inscrição, olhando o gênero (camas). Quem é chamado preenche o formulário de inscrição normal. Cancelar antes do credenciamento abre vaga; no credenciamento, não. Junto: avisar quando quem cancelou se inscreve de novo;
    - **orçamento** de comida e de produtos de limpeza;
    - **Saco Chorão:** só no Jovens Sarados (2º retiro da Crisma), com organização própria. É configuração do retiro, não do grupo;
    - **acesso:** por enquanto, coordenação geral, secretaria e Acolhida; as coordenações dos outros ministérios também têm funções na organização e entram depois (a definir);
  - **carômetro para montar a equipe do retiro:** escolher quem serve em qual retiro olhando as fotos (pedido de 2026-12-03). Usa o carômetro de lista escolhida (ADR-0008).

- **C2: Painéis e análises**
  - painel por grupo e painel geral do Fanuel (pessoas únicas, pessoas em vários grupos, crescimento, regiões);
  - comparação entre anos;
  - **explorador simples**: "contar pessoas por ___ filtrando por ___", com opção de salvar e exportar;
  - opcional: **Looker Studio** com um usuário somente leitura sobre views agregadas.
- **C3: Células e carômetro**
  - distribuição por região e chamada da célula;
  - painel da coordenação de células;
  - ~~prova de conceito do carômetro~~ feita; **carômetro como página do app** entregue no protótipo em 2026-12-03 (ADR-0008): por casa, salinha, célula e ministério, e para qualquer lista (lista de Pessoas filtrada, Filtros do Núcleo). Falta validar as fotos no celular.
- **C4: Caminho do servo**: a primeira versão (filtros prontos + montador de condições) já está no protótipo, com dados fictícios. Falta alimentar com dados reais: importação das planilhas de retiros e da Crisma **a partir de 2025** (os dados do app começam em 2025; não há histórico anterior).
  - elegibilidade ("crismou + retiros do Goff → pode servir na Persê"...);
  - sugestões de convocação.
- **C5: Finanças e orçamentos**
  - **Aba "Orçamento" (coordenação de ministério):** cada ministério monta o orçamento do evento ou do ano, com item, descrição, valor previsto e fornecedor. Depois lança os gastos: valor real, quem pagou, PIX para reembolso e comprovante (link do Drive). Status: previsto → aprovado → pago → reembolsado.
  - **Aba "Financeiro" (coordenação geral):** junta os orçamentos de todos os ministérios. Mostra previsto × gasto por ministério, entradas (inscrições por lote, descontos, extras) × saídas, saldo, reembolsos pendentes e o que falta aprovar. A coordenação geral aprova ou devolve cada orçamento.
  - **O Núcleo** vê o resumo financeiro de todos os grupos.
  - Substitui as planilhas "[K26] Finanças" (abas Base Gastos, Entradas, Gastos, Pagamentos, Resumo), sem fórmulas manuais.
- **C6: Acorda e Inter**
  - Acorda: ações com vagas;
  - Inter: escala de oração.
- **C7: Automação e offline completo**
  - Forms → banco via Apps Script, com fila de revisão;
  - edição offline com fila de envio, começando pela chamada em retiros sem sinal.

Cada versão termina com changelog, atualização do manual do usuário, demonstração e feedback.

---

## 6. Skills, agentes e documentação

**Skills do projeto** (`.claude/skills/`): criadas no P0 e refinadas a cada versão. Já existem `documentacao`, `nova-funcionalidade`, `migration-sql`, `design-system` e `codigo-e-commits`; as outras da tabela são plano.

| Skill | Para quê |
|---|---|
| `documentacao`, `guia-visual`, `roteiro-video` | Ver 6.2 |
| `nova-funcionalidade` | Roteiro e checklist para um módulo novo seguir o padrão. |
| `migration-sql` | Migration com colunas padrão, triggers, políticas por perfil e teste correspondente, com checklist de segurança do repositório público. |
| `design-system` | Tokens e componentes, quando criar um componente novo, regras de usabilidade para não técnicos e textos em PT-BR. |
| `importacao-forms` | Configurar o mapeamento de um novo Form, com validação e deduplicação. |
| `novo-painel` | View SQL, teste de permissão, componente de gráfico e texto explicando o indicador. |
| `release` | Versão, changelog, deploy e checklist pós-deploy. |

**Agentes** (`.claude/agents/`, plano; nenhum criado ainda):
- `revisor-rls`: procura vazamento de dados (repositório público + dados de menores). Ativo a partir da fase B.
- `revisor-usabilidade`: revisa as telas contra o checklist do design system.

### 6.1 Documentação: um pilar do projeto

A documentação é organizada por **público**. Cada camada tem seu formato, seu lugar e seu template.

| Camada | Para quem | O que contém | Formato e onde fica |
|---|---|---|---|
| **1. Técnica** | Quem mantém e desenvolve (você, futuros voluntários, o Claude) | Arquitetura, ADRs (decisões e motivos), modelo e dicionário de dados, README por módulo, padrões de código, CLAUDE.md | Markdown em `docs/tecnica/` e nos módulos |
| **2. Operação** | Manutenção técnica e Núcleo | Publicar uma versão, restaurar backup, checklist de transferência de contas, o que fazer se o banco encher ou o projeto pausar, virada de ano | Markdown em `docs/operacao/`, passo a passo com prints |
| **3. Manual de uso** | Coordenações, ministérios, servos | Um artigo por **tarefa** ("Como fazer a chamada", "Como importar as respostas do Form", "Como montar a equipe do ano"), em linguagem simples, com prints, separado por perfil | Markdown em `docs/manual/`, **exibido dentro do app** na página "Ajuda" e por um botão **"?"** em cada tela que abre o artigo daquela tela |
| **4. Visual e resumida** | Todos, principalmente quem não vai ler o manual | **Guia rápido de 1 página por perfil** (imprimível e para mandar no WhatsApp), "Novidades desta versão" com imagens, **tour de boas-vindas** no primeiro acesso, dicas dentro das telas | PDF/imagem em `docs/visual/`, gerado a partir de um modelo HTML com o visual do design system. Tour e novidades dentro do app |
| **5. Vídeos tutoriais** | Todos | Vídeos curtos (≤ 2 min, uma tarefa por vídeo) | Roteiro em `docs/videos/`. Vídeo no YouTube (não listado) ou no Drive, com link no artigo do manual correspondente |
| **6. Acessos** | Núcleo e coordenações | Política de uso dos dados, textos de consentimento, quem vê o quê (tabela de perfis em linguagem simples) | `docs/acessos/` + página no app |

**Como manter tudo atualizado sem esforço manual:**
- **Prints e gravações automáticas.** Os testes do Playwright, rodando com dados **fictícios**, também geram os prints do manual e as gravações de tela dos fluxos principais. Quando a tela muda, um comando atualiza os prints. Os vídeos usam essas gravações como base, e uma pessoa grava a narração por cima, seguindo o roteiro.
- **Mapa tela ↔ documentação.** Cada artigo do manual, guia rápido e vídeo declara quais telas cobre. Quando uma tela muda, a skill `documentacao` lista tudo que ficou desatualizado. Vídeos desatualizados ganham o selo "regravar".
- **"Pronto" inclui documentação.** Uma funcionalidade só está pronta quando as camadas afetadas foram atualizadas. O checklist fica na skill e no template de PR.
- **Glossário único** (Núcleo, Ministério, Célula, Servo...) usado igualmente nas telas e em todos os documentos.

### 6.2 Skills de documentação

| Skill | Para quê |
|---|---|
| `documentacao` | Ponto de entrada. Ao fim de cada mudança, identifica **quais camadas foram afetadas** (pelo mapa tela ↔ doc) e aplica o template certo de cada uma: ADR, README de módulo, dicionário de dados, artigo de manual, entrada de changelog. Regras de linguagem por público: técnica para a camada 1 e simples, sem jargão, para as camadas 3 e 4. |
| `guia-visual` | Gera o guia rápido de 1 página, as "Novidades da versão" e os textos do tour de boas-vindas, usando o modelo visual do design system. |
| `roteiro-video` | Gera o roteiro de um tutorial: objetivo, cenas com a tela e a ação, texto de narração, duração-alvo, e quais gravações automáticas usar. Também mantém a lista de vídeos e quais precisam ser regravados. |

**Começa no P0:** estrutura de `docs/`, templates de todas as camadas, glossário, skill `documentacao`. As skills `guia-visual` e `roteiro-video` são criadas no P2, quando já existem telas reais.

---

## 7. Próximos passos

Os passos iniciais do plano (docs, modelo de dados, identidade visual, Organization e P0) estão feitos. O que falta em cada versão está anotado na seção 5, e as pendências de cada módulo, no README dele. A fase A está encerrada, com as planilhas reais já conferidas. A fase B já tem plano em etapas (seção 5) e começa pelos combinados e pelas contas.

---

## 8. Verificação

- **Por versão:**
  - Vitest;
  - testes de SQL;
  - Playwright nos fluxos críticos (importar, chamada, ficha), em telas de PC e celular.
- **Protótipo:**
  - importar uma planilha real num computador e conferir as contagens contra a planilha original;
  - recarregar a página e verificar que os dados continuam lá;
  - testar no Edge/Chrome do Windows e no celular instalado como app.
- **Usabilidade:** antes de fechar cada versão, 2 ou 3 servos não técnicos fazem uma tarefa real sem ajuda, como "faça a chamada de hoje".
- **Documentação:** ao fechar cada versão, a skill `documentacao` confirma que nenhum item do mapa tela ↔ doc ficou desatualizado e que os prints foram regerados. Um servo não técnico segue um artigo do manual sozinho e diz onde travou.
- **Painéis:** cada indicador é conferido contra uma contagem manual. Na fase B, um servo não pode ver números de outro grupo.
- **Fase B:**
  - RLS com teste "consegue / não consegue" para cada perfil;
  - restauração do backup no projeto de testes;
  - alerta de backup parado;
  - medição de volume com `pg_database_size`.
