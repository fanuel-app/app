# Módulo: pessoas

> Camada 1 (técnica).

## Para que serve
Lista de pessoas de um grupo no ano, ficha da pessoa, cadastro e importação guiada de planilhas.

## Grupos que usam
Todos. Onde fica a turma de cada grupo é configuração: `TURMA_DO_GRUPO` em `core/dados/tipos.ts` (Crisma → `crisma_matriculas`; demais → `grupo_participantes`).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/pessoas` (**Participantes**: só quem passa em `ehParticipante`; quem serve fica em Servos; `?ver=fotos` mostra o carômetro) | `Pessoas.tsx` | todos do grupo e o Núcleo | `encontrar-uma-pessoa.md` |
| `/g/:grupo/pessoas/:pessoa` | `FichaPessoa.tsx` | todos do grupo e o Núcleo | `encontrar-uma-pessoa.md` |
| `/g/:grupo/pessoas/nova`, `/:pessoa/editar` | `FormularioPessoa.tsx` | quem edita | `cadastrar-ou-editar-ficha.md` |
| `/g/:grupo/pessoas/importar` | `Importar.tsx` (+ `EscolhaFormulario.tsx`), aberta pelo cartão **Importar planilha** de Dados (`modulos/dados-aparelho/`) | quem edita | `importar-planilha.md`, `modelo-formulario-retiro.md` |
| `/g/:grupo/pessoas/planilhas` | `Planilhas.tsx` | quem edita | `conectar-planilha.md` |

## Dados
Tabelas `pessoas`, `pessoas_documentos`, `responsaveis`, `consentimentos`, `crisma_matriculas`, `grupo_participantes`, `importacoes`, `importacao_itens` ([modelo](../../../../docs/tecnica/dados/modelo.md)). Migration `20261129000001_importacoes.sql`. Implementação em `core/dados/pglite-pessoas.ts`. Leitura de CSV e XLSX em `core/importacao/planilha.ts` ([ADR-0005](../../../../docs/tecnica/adr/0005-leitura-de-planilhas-sem-biblioteca.md)).

## Permissões (fase A: só na tela)
| Perfil | Ver lista e ficha | Contatos, CPF, observações | Histórico | Criar, editar, importar, apagar | Marcar que saiu |
|---|---|---|---|---|---|
| Coordenação geral de qualquer grupo (Núcleo) | sim | sim | todos os grupos | em todos os grupos | não (vê o aviso no próprio grupo) |
| Coordenação geral do Fanuel | sim | sim | todos os grupos | em todos | não (vê o aviso) |
| Secretaria | próprio grupo | sim | todos os grupos | no próprio grupo | só a da Crisma |
| Outras coordenações de ministério | próprio grupo | não | todos os grupos | não | não |

`podeEditarPessoas` e `podeMarcarSaida` em `core/permissoes/perfis.ts`. `podeVerPresenca` (painel e aviso de saída) não acompanha a edição: continua com a coordenação geral do próprio grupo, a do Fanuel e a secretaria.

A ficha é aberta pelo id. Na fase B, a RLS precisa impedir abrir a ficha de alguém de outro grupo pelo endereço.

## Layout da ficha
`FichaPessoa.tsx`, sem abas. No topo: foto ou iniciais, nome, apelido, idade, o papel no grupo e no ano (`papelNoAno`: a turma; sem turma, a equipe) e os botões **WhatsApp**, **Ligar** (quem vê contatos) e **Editar ficha** (quem edita). Em destaque, a **Caminhada no Fanuel**: o histórico de todos os grupos, por ano, com 3 números (`resumoCaminhada` em `caminhada.ts`: anos com registro, retiros feitos ou servidos, anos na equipe) e o aviso "(a partir de `HISTORICO_DESDE`)", em `core/dados/base.ts`. Em **Mais informações**, nesta ordem, partes que abrem com um toque (`<details>`; o aparelho lembra quais ficaram abertas em `localStorage`, chave `fanuel.ficha.abertas`):
- **Dados pessoais:** nascimento, celular, CPF e observações. Gênero, escola, bairro, rua e a casa da Crisma não aparecem na ficha (continuam no formulário e na importação). A paróquia aparece aqui só quando a pessoa não tem a parte do grupo.
- **Família:** responsáveis, irmãos e **Adicionar irmão**.
- **\<Grupo\> \<ano\>**: só se a pessoa tem turma, casa, salinha, célula ou presença no grupo e ano (hoje, a Crisma). Saída da turma (`SaidaTurma`), salinha, célula, paróquia, presença e sacramentos (quem vê contatos). O resumo da parte fechada já diz se a pessoa saiu.
- **Respostas das inscrições:** respostas dos formulários (quem vê contatos).

**Observações:** respostas vazias de formulário ("não", "não tem", ".") não são importadas nem mostradas (`observacaoRelevante` em `core/importacao/texto.ts`, sempre pela resposta inteira). A Acolhida vê as observações (não os contatos) de quem participa ou serve no grupo no ano (`podeVerObservacoes`).

No PC (a partir de 1100px), a Caminhada fica numa coluna larga e as outras partes, numa coluna estreita ao lado.

## Repetidas e irmãos
`semelhantes.ts` é função pura sobre `dados.comparacao()`. Repetida exige nome parecido (mesmo primeiro nome) mais um dado em comum, ou mesmo CPF. Homônimos com CPF e nascimento diferentes não entram. Irmãos: celular do responsável (ignorado se aparece em mais de 6 pessoas) ou nome completo do responsável mais um sobrenome em comum. Irmãos confirmados (`pares_conferidos.tipo = 'irmaos'`) sempre formam família, mesmo sem dado em comum, e deixam de ser apontados como repetidos (gêmeos). `Familia.pendentes` são as ligações ainda não confirmadas; vazio = família confirmada. A ficha e as Faltas usam isso. `AdicionarIrmao` (aba Família da ficha) grava `irmaos` para um par sem dado em comum; o Desfazer usa `desfazerConferencia`.

## Regras de negócio
1. Busca tolerante a acento, começo de palavra e 1–2 letras erradas: `core/importacao/texto.ts`.
2. O mesmo schema Zod (`schemas.ts`) valida o formulário e cada linha da importação.
3. Reconhecimento de colunas: `campos.ts`. Só vira autorização uma coluna que fale de dados ou de imagem; compromissos ("concordo com o limite de faltas") ficam de fora.
4. **Juntar sozinho** só com nome idêntico e mesmo nascimento, ou mesmo CPF e nome compatível. Nome parecido (gêmeos, erro de digitação) e mesmo CPF com outro nome (irmãos com o CPF da mãe) vão para a pessoa decidir; sem decisão, entra ficha nova.
5. Atualizar pela planilha: valor preenchido substitui; vazio não apaga.
6. Resposta repetida na própria planilha: vale a última.
7. Desfazer devolve as fichas ao estado anterior à importação. Edições feitas depois também se perdem (a tela avisa).
8. Quem já saiu da turma continua como "saiu" se aparecer numa planilha do mesmo ano.
9. **Respostas da inscrição** (`inscricao_respostas`): coluna que não é campo da ficha vira `resposta` (padrão para o que `reconhecer` não conhece; várias colunas podem ir para lá). O **Ano escolar** é uma resposta com `campo = 'ano_escolar'`, que aparece na lista (filtro, coluna, linha de apoio). Resposta igual não é regravada; diferente substitui a anterior, que volta se a importação for desfeita (`antes.respostasApagadas`). Ficam na inscrição do grupo/ano (ou do retiro), não na ficha. Coluna repetida de um campo da ficha também vira `resposta`, em vez de se perder.
10. **Foto:** coluna com "foto" no título (que não seja autorização, comprovante ou certidão) vai para `foto`. `lerDriveId` tira o código do link do Drive para `pessoas.foto_drive_id`. A ficha mostra a miniatura (`carometro/FotoDrive.tsx`) para todos do grupo; sem acesso à pasta, as iniciais. No formulário, o campo do link coloca, troca e remove (`fotoDriveId: null` remove; `undefined` mantém). Importação sem foto não apaga; planilha conectada não troca a que já existe.
11. **Que formulário é** (`TipoFormulario`, [ADR-0009](../../../../docs/tecnica/adr/0009-tipos-de-formulario-e-historico.md)): `turma` → turma do ano; `retiro` → `participacoes` (retiro escolhido ou `retiroNovo`, criado na mesma transação e desfeito junto); `servos` → `equipe_membros` (papel `servo`, sem ministério). `camposDoTipo` esconde sacramentos e ano escolar fora da turma; o que for reconhecido como eles vira `resposta`. O modelo de formulário de retiro (`modelo-retiro.ts`) tem teste que garante o reconhecimento de cada pergunta; mudou o modelo, mude o manual.
12. **E-mail:** o app não guarda e-mail de ninguém. Coluna de e-mail (inclusive do responsável) é `ignorar` e não vira resposta. As colunas `pessoas.email` e `responsaveis.email` continuam no banco, sem uso.
13. **Intercâmbio** (`SaidaTurma.tsx`, `situacaoNaTurma` em `core/dados/pglite-faltas.ts`): sem campo de motivo (`motivo_saida` nulo). Ao marcar, o app conta as faltas até o dia da saída (`faltasAte`, mesma regra da tela Faltas) e grava em `crisma_matriculas.faltas_na_saida`. O aviso da ficha mostra "Tinha N faltas até o dia em que saiu". Voltar para a turma ou trocar para "Saiu" limpa o número.
14. **Autorizações** (uso dos dados e de imagem): a ficha e o formulário não mostram mais. A mensagem de autorização já vem nos formulários de inscrição, e a importação continua gravando em `consentimentos`. Salvar a ficha não mexe nelas (`consentimentoDados`/`consentimentoImagem` ficam `undefined`).
15. **Idade:** `idadeEm` (`core/datas.ts`), pelo relógio do aparelho, no formulário, na ficha e na lista. O `age()` do PGlite usa a data em UTC (depois das 21h de Brasília já é o dia seguinte); Filtros, Servos e Painel ainda calculam no banco.

## Planilhas conectadas
Na turma de um grupo com a tela [Inscrições](../inscricoes/README.md), as respostas passam pela triagem: quem tem problema espera lá, sem ficha. Regras e cuidados com a chave na [ADR-0007](../../../../docs/tecnica/adr/0007-planilhas-conectadas-com-conta-de-servico.md). `sincronizar.ts` (regras), `estadoSync.ts` (quando roda), `core/google/` (chave e leitura).

## Testes
`sincronizar.test.ts`, `core/google/google.test.ts`, `campos.test.ts`, `importacao.test.ts` (ponta a ponta, 650 linhas, gêmeos e irmãos), `core/importacao/planilha.test.ts`, `core/dados/pglite-local.test.ts`.

## Pendências
- **A validar:** conta de serviço e planilha reais.
- Avisar quando uma linha some da planilha. Pagamento, camisa, restrição alimentar, vagas e lista de espera do retiro (C1).
- **A validar:** .xlsx baixado do Google Planilhas e do Excel (o teste usa um arquivo montado no próprio teste).
- Baixar em .xlsx (hoje, CSV). Testes Playwright e prints automáticos.
- Marcar que saiu, com data e motivo (P2). Lixeira de fichas apagadas (fase B).
