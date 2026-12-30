# Modelo de dados

> **Status: rascunho v3** (estrutura completa das pastas 2025/2026 da Crisma).
> **Status anterior: rascunho v2.** Refinado com a [análise das planilhas atuais](analise-planilhas-atuais.md) em 2026-11-28. Os itens marcados como **(a confirmar)** dependem de resposta da coordenação.
> Usa o vocabulário do [glossário](../../glossario.md).

## Colunas padrão (toda tabela)

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | uuid | Gerado no cliente, para que dois aparelhos nunca criem o mesmo ID |
| `created_at` | timestamptz | Preenchido pelo banco |
| `updated_at` | timestamptz | Atualizado por trigger. A atualização incremental usa esta coluna |
| `deleted_at` | timestamptz null | Soft delete: nada é apagado de verdade |
| `updated_by` | uuid null | Usuário que alterou por último (fase B) |

## Diagrama (visão geral)

```
pessoas ─┬─< consentimentos
         ├── pessoas_saude, pessoas_filiacao (acesso restrito)
         ├─< sacramentos
         ├─< casa_membros >── casas (Crisma)
         ├─< carteira_acompanhamento (servo → crismando)
         ├── pessoas_documentos (CPF, acesso restrito)
         ├─< responsaveis
         ├─< contatos_familia
         ├─< pendencia_entregas >── pendencias_evento >── eventos
         ├─< salinha_membros >── salinhas (Crisma)
         ├─< equipe_membros >── ministerios >── grupos
         │        │                                │
         │        └── anos ────────────────────────┤
         ├─< participacoes >── eventos >───────────┘
         ├─< presencas >────── eventos (tipo encontro)
         ├─< crisma_matriculas >── anos
         └─< celula_membros >── celulas >── ministerios (tipo celulas)
importacoes (log + mapeamento de colunas por formulário)
```

## Tabelas

### `pessoas`: cadastro único
nome, nome_normalizado (sem acentos e em minúsculas, usado na busca), apelido, data_nascimento, telefone (só dígitos com DDD, ex.: `31999999999`), escola, bairro, rua (rua e número), regiao, paroquia, batizado, batismo_paroquia, primeira_comunhao, primeira_comunhao_paroquia, foto_drive_id (só o ID do arquivo no Drive, sem imagem no banco), observacoes. A coluna `email` existe, mas o app não usa mais. `grupos.config.paroquia`: quem foi da turma do grupo é mostrado como dessa paróquia (Crisma: Paróquia Bom Jesus do Vale).
- **Duplicados**, por ordem de confiança:
  1. **CPF**, quando os dois registros têm: junta automaticamente, com relatório;
  2. telefone normalizado;
  3. nome aproximado + data de nascimento.

  Nos itens 2 e 3, o sistema só **sugere** ("parece ser a mesma pessoa?") e nunca junta sozinho.

### `pessoas_documentos`: CPF separado e protegido
pessoa_id, cpf (só os 11 dígitos, validado pelo dígito verificador), rg (texto livre, usado, por exemplo, na lista do ônibus), origem (`form` | `importacao` | `manual`).
- **Por que existe:** hoje o CPF é o identificador usado para cruzar planilhas, então ele é a melhor chave de deduplicação. Também é um dado sensível (LGPD), por isso fica numa **tabela à parte**, com regra de acesso própria.
- **Quem vê:** só a coordenação geral do grupo, a secretaria (`coord_ministerio` do ministério secretaria) e o Núcleo.
- **Na tela, aparece mascarado** (`***.456.789-**`). O botão "mostrar" fica só para quem tem permissão.
- Não aparece em listas, exportações comuns, prints ou painéis. Só entra na exportação "Exportar tudo", com aviso.
- **Limitação conhecida:** guardar o CPF "embaralhado" (hash) em vez do número não protegeria de verdade. Há só ~1 bilhão de CPFs possíveis, então dá para descobrir o original por força bruta. Por isso a proteção vem da tabela separada com acesso restrito, não do hash.
- O CPF também é **opcional**: a pessoa pode existir sem ele (ex.: servos antigos).

### `responsaveis`: até 2 por pessoa (menores)
pessoa_id, ordem (1 | 2), nome, telefone, email, parentesco, observacao, no_grupo_de_pais (bool: entrou no grupo de WhatsApp dos pais). A coluna `email` existe, mas o app não usa mais.

### `pessoas_saude`: dados sensíveis de saúde (acesso restrito)
pessoa_id, restricao_alimentar, necessidades_especiais, medicamentos, observacao. Visível só para a coordenação, a secretaria e quem coordena o retiro.

### `pessoas_filiacao` (usado na Celebração)
pessoa_id, nome_mae, nome_pai, cidade_nascimento.

### `sacramentos`
pessoa_id, tipo (`batismo` | `primeira_eucaristia` | `crisma`), recebeu (bool), paroquia, data, certidao_drive_id, certidao_conferida (bool). A lista "crismandos sem sacramento" vira um filtro desta tabela.

### `irmaos`
pessoa_a_id, pessoa_b_id. Útil para separar ou juntar irmãos em casas, salinhas e células, e para contato com a família.

### `contatos_familia`: registro de ligações e mensagens (migration 20261129000003)
pessoa_id, grupo_id, ano_id, evento_id (opcional), motivo (`faltas` | `retiro` | `entrega_pendente` | `outro`), meio (`ligacao` | `whatsapp` | `pessoalmente`), quem_atendeu (`crismando` | `responsavel_1` | `responsavel_2`), resultado (`feito` | `sem_resposta` | `retornar` | `dispensado`), observacao, feito_por_nome (fase A), faltas_na_epoca, data. Acesso: secretaria e coordenações gerais.

### `modelos_mensagem`
grupo_id, nome, texto com campos (`{nome}`, `{faltas}`, `{limite_faltas}`, `{data}`). Na tela, o botão "Enviar pelo WhatsApp" abre o WhatsApp com o texto preenchido. Nada é enviado automaticamente.

### `consentimentos`
pessoa_id, tipo (`dados` | `imagem`), concedido (bool), data, origem (`form` | `importacao` | `manual`), dado_por_responsavel (bool).
A ficha e o formulário de edição não mostram nem mudam as autorizações (a mensagem de autorização vem nos formulários de inscrição); elas entram pela importação. `Ficha.consentimentos` continua sendo lido, sem uso na tela.

### `grupos`
slug (`perse`, `crisma`, `goff`, `master`, `inter`, `acorda`), nome, dia_semana, config (jsonb: módulos ativos e regras, ex.: `{ "presenca": true, "retiro_obrigatorio": 1, "limite_faltas": 3, "celulas": { "frequencia": "semanal" } }`).

### `anos`
ano (int), ativo (bool), equipe_aberta (bool: o Núcleo abriu o ano para montar a equipe; faz o ano aparecer no seletor mesmo sem turma ou encontros), montagem_concluida_em (timestamptz: quando o Núcleo concluiu a montagem da equipe do ano; nulo = ainda montando, e o início do Núcleo mostra o atalho).

### `ministerios`
grupo_id, nome, tipo (`secretaria` | `braco` | `midia` | `decoracao` | `acolhida` | `animacao` | `musica` | `coordenacao` | `celulas` | `outro`), ordem. O catálogo vale para todos os anos. Encerrar preenche `deleted_at` (só se ninguém estiver nele no ano) e os anos passados continuam mostrando o nome. `coordenacao`, `secretaria` e `celulas` não podem ser encerrados (outras telas dependem deles). Ministérios criados pelo Núcleo têm tipo `outro`.

### `equipe_membros`: de onde saem as permissões
pessoa_id, grupo_id, ano_id, ministerio_id (null para a coordenação geral), papel (`coord_geral_fanuel` | `coord_geral` | `coord_ministerio` | `servo`).
- Uma linha por pessoa **por ministério**: quem serve em dois tem duas linhas; `ministerio_id` vazio = "Sem ministério" (ex.: veio da inscrição de servos). Tirar da equipe preenche `deleted_at`.
- `servo` diz que a pessoa serve na equipe; **não dá acesso ao app**. Entram só a secretaria e as coordenações (2026-11-29).
- **Núcleo** = `coord_geral` de qualquer grupo no ano ativo, mais `coord_geral_fanuel`.

### `celulas` e `celula_membros`
- `celulas`: ministerio_id (tipo `celulas`), ano_id, numero (ex.: 1–35, único no ano), regiao (texto livre, ex.: "buritis 1"), dia_semana, frequencia (`semanal` | `quinzenal`), endereco, link_mapa (opcional), lotacao_ideal (opcional).
- `celula_membros`: celula_id, pessoa_id, funcao (`conduz` | `participante`), entrou_em, saiu_em. A troca de célula fecha o vínculo antigo e abre um novo, o que guarda o histórico.
- `pedidos_troca_celula`: pessoa_id, celula_atual_id, celula_desejada_id, motivo, status (`pendente` | `feito` | `recusado`). A tela mostra a lotação das duas células.

### `casas` e `casa_membros` (Crisma): o terceiro agrupamento
A turma do ano é dividida em **4 casas** (Eucaristia, Juventude, Cruz, Virgem Maria), cada uma com subdivisão **Claro** e **Escuro**.
- `casas`: grupo_id, ano_id, nome, cor (token do design system), subdivisao (`claro` | `escuro` | null).
- `casa_membros`: casa_id, pessoa_id.
- As casas organizam o credenciamento dos retiros, o controle de faltas e as cores dos crachás.
- **O crismando pertence ao mesmo tempo a 1 casa + 1 salinha + 1 célula.**

### `carteira_acompanhamento`: cada servo da secretaria acompanha seus crismandos (migration 20261129000004)
servo_pessoa_id, pessoa_id, grupo_id, ano_id, contexto (`geral` | `faltas` | `retiro` | `celebracao`; hoje só `geral`). Uma pessoa tem um servo por grupo, ano e contexto. Acesso: secretaria e coordenações gerais.

### `salinhas` e `salinha_membros` (Crisma)
Os encontros de domingo da Crisma têm dois formatos: **pregação** (todos juntos, uma pessoa fala) ou **salinhas** (os crismandos se dividem em subgrupos fixos para a catequese).
- `salinhas`: grupo_id, ano_id, nome (ex.: títulos de Nossa Senhora e de santos), `vagas` (quantos cabem; vazio = divide o resto) e `mais_velhos` (no máximo uma por ano).
- A salinha mostra a `pessoas.observacoes`. `salinha_obs_lida` guarda a observação sobre a qual houve um ajuste: enquanto for igual, vale `salinha_resumo` (texto editado; nulo = não mostrar). Se a observação mudar, o ajuste deixa de valer. Fase B: a leitura de `observacoes` precisa de política por perfil (dado sensível de menores).
- `salinha_membros`: salinha_id, pessoa_id, funcao (`catequista` | `apoio` | `crismando`).
- `salinha_grupinhos`: grupo_id, ano_id, `regra` (`juntos` | `separar` | `duplas`); as pessoas ficam em `salinha_grupinho_pessoas` (grupinho_id, pessoa_id). Fase B: só quem monta as salinhas lê e muda.
- Os **catequistas** são servos da equipe da Crisma. **A confirmar:** se "catequese" é um ministério próprio ou se os catequistas vêm de vários ministérios.
- A chamada é feita **pela Secretaria** (por casa, em 2026), mesmo nos encontros em formato `salinhas`.

### `eventos`
grupo_id, ano_id, tipo (`encontro` | `retiro` | `acao` | `celebracao` | `reuniao` | `sem_encontro`), nome, data_inicio, data_fim, local, vagas, tema (catequese).
- `formato` (encontros): `pregacao` | `salinhas` | `reposicao`. Também guarda `conteudo` (tema ou nome de quem pregou, como na linha da planilha de chamadas) e `pregador` (quem prega, em encontro criado no app; o histórico importado continua só em `conteudo`). `comentario` é um recado opcional do encontro ou da reunião, mostrado no Cronograma.
- `serie` (só para retiros): identifica o retiro que se repete todo ano com o mesmo nome. Exemplos: na Crisma, `kerigma` e `jovens_sarados`; nos outros grupos, outros nomes. Com isso dá para comparar "Kerigma 2025 × Kerigma 2026" e calcular o retiro obrigatório ("fez pelo menos um entre as séries X e Y"). A tabela `series_retiro` (grupo_id, slug, nome) guarda os nomes por grupo.

### `participacoes`
evento_id, pessoa_id, tipo (`participante` | `servo`), funcao (sem uso desde a migration 20261228000700, ver `participacao_funcoes`), status_inscricao (`inscrito` | `confirmado` | `lista_espera` | `cancelado`), status_pagamento (`pago` | `pendente` | `isento` | null), reinscrita_em (cancelou e respondeu o formulário de novo; vazia quando alguém decide).

Quem sai da equipe ou cancela a inscrição fica com `status_inscricao = 'cancelado'`, para a releitura da planilha não trazer de volta.

### `participacao_funcoes` (migration 20261228000700)
participacao_id, ministerio_id **ou** funcao (sempre um dos dois). O que o servo faz no retiro: um ministério do grupo ou uma função só do retiro (`Cozinha`, `Intercessão`, `Limpeza`, `Pregação`, ou o texto que veio do histórico). Uma linha por função. Convidado = quem não está em `equipe_membros` do grupo no ano. Acesso (fase B): vê o Núcleo, a coordenação da secretaria e a Acolhida do grupo; muda a coordenação geral do grupo, a do Fanuel e a coordenação da secretaria.

### `retiro_familias` (migrations 20261228000800 e 0900)
evento_id, ordem, nome, idade_de, idade_ate (só nas famílias por intervalo de idade). As famílias de um retiro. Quem é da família aponta para ela em `participacoes.familia_id`: o participante é filho; o servo é pai ou mãe, se tiver a função "Pai de família" em `participacao_funcoes` ou se for líder de célula do grupo no ano do retiro. Líder que não vai ser pai: `participacoes.lider_nao_e_pai` (migration 20261228001000). Montar de novo cria famílias novas e apaga as antigas (soft delete). Acesso (fase B): vê quem vê a equipe do retiro; muda quem monta a equipe e a coordenação da Acolhida do grupo.

### Escalas do retiro (migration 20261230000100)
- `escalas_config`: evento_id (uma linha por retiro) e montada.
- `escalas`: evento_id, ordem, nome, ligada (o retiro tem ou não).
- `escala_turnos`: escala_id, ordem, dia, inicio, fim, nome (o momento, como "Jantar"; vazio = hora marcada), lugar ("Cozinha"), pessoas, pontos, genero. `dia` conta do primeiro dia do retiro (0) e `inicio`/`fim` são minutos desde a meia-noite dele: 1560 é 2h da manhã seguinte, na "noite de sexta". Com nome, `inicio` e `fim` só dão a ordem e não aparecem na tela. O momento "Banho" tem a hora da refeição em que acontece; com 17h, falta escolher.
- `escala_pessoas`: turno_id, pessoa_id. Quem sai da equipe do retiro deixa de aparecer, e o lugar fica vazio.
- `escala_regras`: evento_id, ordem, ministerio_id **ou** funcao (os dois vazios = vale para todos), dia (vazio = todos), tipo (`so`, `nao`, `fora`, `sem_madrugada`, `max_retiro`, `max_dia`, `exclui`, `seguidas`, `descanso`, `genero`), escala_id (só em `so`, `nao` e `exclui`), outra_escala_id (só em `exclui`), valor (número de escalas, só em `max_retiro` e `max_dia`).

Como cada grupo começa: `grupos.config.escalas_padrao`. Lugares vazios, repetições e regras não cumpridas são calculados na tela, não guardados. Acesso (fase B): igual ao de `retiro_familias`.

### Credenciamento do retiro (migration 20261231000100)
- `credenciamento_config`: evento_id (uma linha por retiro), por (`letra`, `casa`), inicios (por letra: a primeira letra de cada mesa), avisa_remedio. Sem linha, vale `grupos.config.credenciamento_padrao`.
- `credenciamento_pessoas`: evento_id, pessoa_id, chegou, vai_direto (não passa no credenciamento), chega_dia (conta do primeiro dia, 0; vazio = não se sabe), falta_autorizacao, pagamento_pendente, nao_volta_de_onibus, recado. Quem cancela fica em `participacoes.status_inscricao`.

Fica separado de `participacoes` para que, na fase B, quem ajuda numa mesa pelo link mexa só nisto e no cancelamento. Acesso (fase B): vê quem vê a equipe do retiro; marcam a secretaria do grupo e as coordenações gerais.

### Ônibus e carros do retiro (migration 20261231000300)
- `onibus`: evento_id, numero, lugares, saiu_ida, saiu_volta.
- `onibus_contagens`: onibus_id, sentido (`ida`, `volta`), quantos (1 = entrou um; negativo = correção). **Um toque, uma linha**, e o total é a soma: dois celulares contando juntos não apagam a conta um do outro.
- `onibus_lideres`: onibus_id, pessoa_id. No app, cada pessoa lidera um ônibus só.
- `transporte_servos`: evento_id, pessoa_id, sentido, como (`onibus`, `dirige`, `carona`), carro_de (quem dirige), dia (conta do primeiro dia, 0; -1 = um dia antes), hora, lugar, lugares (sem contar quem dirige). Sem linha na ida, vai de ônibus; sem linha na volta, igual à ida.

Não existe lista de passageiros, por decisão do grupo. Quantos vão e quantos voltam é calculado na tela. Acesso (fase B): vê quem vê a equipe do retiro; mudam a coordenação geral do grupo, a do Fanuel, a da secretaria e a da Acolhida. Os servos da secretaria e o link de convidado de quem controla os ônibus mexem só na contagem e na saída.

### `pendencias_evento` e `pendencia_entregas`: checklist genérico por participante
Generaliza o "Saco Chorão": envelope da família, autorização assinada, pagamento, item a levar.
- `pendencias_evento`: evento_id, nome (ex.: "Envelope da família"), prazo, obrigatoria.
- `pendencia_entregas`: pendencia_id, pessoa_id, status (`pendente` | `entregue` | `atrasado` | `dispensado`), conferido_por, observacao.

O painel do evento mostra o que falta por casa, célula ou salinha, gera a lista de atrasados e liga com `contatos_familia` e os modelos de mensagem.
- Pendências também podem ser **do ano** (sem evento): inscrição na célula, certidões, grupo de pais. Nesse caso, `evento_id` é null e `ano_id` + `grupo_id` são preenchidos.

### Retiros: campos da participação
`participacoes` ganha: tamanho_camisa, nome_cracha (servos), casa_id (crismando), lote (`1` | `2` | ...), valor, desconto, parcelado (bool), comprovante_drive_id, autorizacao_responsavel (bool), brindes (bool), observacoes_logistica (dias, saída mais cedo).
- **Check-in:** `checkins` (participacao_id, tipo `chegada` | `saida`, horario, feito_por).
- **Lista de espera:** já existe, fora de `participacoes`: ver `lista_espera`, abaixo.

### Celebração
Evento do tipo `celebracao` com várias **datas/turnos** (`evento_sessoes`: evento_id, data, descricao). Na participação: sessao_id escolhida, padrinho_nome, padrinho_telefone, padrinho_requisitos_ok (bool), padrinho_presente (bool), confessou (bool), horario_confissao, pegou_camisa (bool). Crisma de adultos = mesma estrutura, com outro público.

### Início dos dados
Os dados do app começam em **2025**. Não haverá importação de anos anteriores: quem crismou antes de 2025, por exemplo, não terá esse registro.

### Histórico e filtros prontos
- Quem **crismou** em cada ano: `crisma_matriculas` com `status = 'crismado'` no `ano_id` daquele ano (um registro de `anos` por ano).
- Quem **participou** ou **serviu** num retiro: `participacoes.tipo` (`participante` | `servo`) no evento de tipo `retiro`, identificado por `grupo + serie + ano`.
- Quem **frequentou** ou **conduziu** célula: `celula_membros.funcao` (`participante` | `conduz`); o grupo vem de `celulas.ministerio_id → ministerios.grupo_id`.
- Os retiros contam **pela quantidade** no ano (`participou_retiros` / `serviu_retiros` com `quantos`, ex.: `[2]` = nos dois, `[0]` = em nenhum), porque os nomes mudam todo ano.
- A busca (`buscarPorCondicoes(condicoes, modo)`) transforma cada condição num conjunto de pessoas e cruza com `intersect` (`modo = 'todas'`) ou junta com `union` (`'alguma'`). Condições de "não" partem de todas as pessoas com `except`.

### `filtros_salvos` (migration 20261210000003)
nome, condicoes (jsonb, no formato de `Condicao` em `app/src/core/dados/tipos.ts`), modo (`todas` | `alguma`). Sem grupo nem ano: vale para todo o Núcleo e os prontos não ficam aqui (são do app, em `modulos/filtros/condicoes.ts`). Acesso: Núcleo. Antes, os filtros ficavam no `localStorage` do aparelho; eles vêm para cá na primeira vez que a tela Filtros abre. Os nomes dos retiros dos outros grupos nos dados fictícios (Mandamentos, Milagres, Ecclesiae, Raízes, Retiro Master 1/2) são **exemplos, a confirmar**.

### `avaliacoes_servo` (migration 0002)
pessoa_id, grupo_id, ano_id, avaliador_pessoa_id, recomendacao (`continuar` | `trocar_grupo` | `trocar_ministerio` | `pausar`), pontos_fortes, a_desenvolver, observacao. Uma por pessoa, grupo e ano. Sem nota numérica. Acesso: Núcleo e coordenação geral do grupo.

### Finanças (C5, mas o modelo já fica previsto)
- `orcamentos`: grupo_id, ano_id, evento_id (opcional), ministerio_id, status (`rascunho` | `enviado` | `aprovado` | `devolvido`), aprovado_por, observacao_coordenacao.
- `orcamento_itens`: orcamento_id, item, descricao, valor_previsto, fornecedor.
- O lançamento (`lancamentos`, abaixo) aponta para o `orcamento_item_id` quando for um gasto previsto.
- `lancamentos`: grupo_id, evento_id (opcional), ministerio_id, tipo (`entrada` | `saida`), categoria, descricao, valor, data, quem_pagou_ou_recebeu, chave_pix, status (`pendente` | `pago` | `reembolsado`), comprovante_drive_id.
- As entradas de inscrição podem ser geradas a partir de `participacoes` (lote, valor, desconto).
- Resumo calculado por view, sem fórmulas manuais.

### Documentos gerados
Crachás (com a cor da casa), etiquetas, listas por casa, salinha ou célula, carômetro, declarações (participação/conclusão), lista do ônibus. São gerados a partir de filtros, como PDF no navegador. O carômetro é uma página do app (`/g/:grupo/carometro`), impressa pelo navegador; as fotos vêm do Drive como miniatura (ADR-0008).

### `presencas`
evento_id (encontro ou encontro de célula), pessoa_id, status (`presente` | `atraso` | `falta` | `justificada`), motivo_justificativa, observacao.
- **Divisão da chamada** é configurável por grupo/ano em `grupos.config.chamada_por` (`casa` | `salinha` | `celula` | `turma`). Na Crisma de 2026, a chamada foi feita **por casa**: cada secrê faz a chamada da sua casa e o total soma as casas.
- **Retiro com inscrição antes** (`grupos.config.retiro_com_inscricao`, Crisma): no histórico, um nome só parecido e não confirmado fica de fora. Nos outros grupos, ganha ficha própria.
- **Justificada conta como falta** a partir do ano em `grupos.config.justificada_conta_desde` (Crisma: 2026). Aparelho sem a configuração segue o padrão do app.
- **Os retiros contam como encontro** na contagem de faltas (configurável em `grupos.config.retiro_conta_como_encontro`).
- **Faixas de alerta** (configuráveis, hoje: 3 seguidas, 5, mais de 5, mais de 10) ficam em `grupos.config.alertas_faltas`. Cada alerta tem um status de tratamento (`pendente` | `contatado` | `resolvido` | `ignorar`, ex.: "já é crismado"), registrado em `contatos_familia`.
- **Reposição (Intensivão):** evento do tipo `encontro` com `formato = 'reposicao'`. A presença nele abate faltas conforme regra configurável (**a confirmar**).

### `crisma_matriculas`
pessoa_id, ano_id, status (`ativo` | `desistente` | `intercambio` | `crismado`), data_saida, motivo_saida, faltas_na_saida, disponibilidade (texto: rotina e restrições de horário, como na aba "Obs").
- `faltas_na_saida` (migration `20261210000002`): no **intercâmbio**, quantas faltas a pessoa tinha até `data_saida`, contadas ao marcar com a mesma regra da tela Faltas (`statusDeFalta` e `retiro_conta_como_encontro`). Fica guardado para quando ela voltar. No intercâmbio `motivo_saida` fica nulo (o motivo é o próprio intercâmbio). Nulo também em quem só saiu, voltou para a turma ou teve a saída importada pelo histórico.
- O limite de faltas fica em `grupos.config.limite_faltas` (hoje **5** na Crisma, segundo a mensagem-modelo).

### `grupo_participantes` (migration 20261129000001)
pessoa × grupo × ano, status (`ativo` | `saiu`), data_saida, motivo_saida. Participantes dos grupos que não são a Crisma.

### `importacoes` e `importacao_itens` (migration 20261129000001)
- `importacoes`: grupo_id, ano_id, tipo (`turma` | `retiro` | `servos` | `historico_divisoes` | `historico_situacao` | `historico_presencas` | `historico_retiros`, desde a migration 20261203000002; antes, `inscricoes` = `turma`), evento_id (retiro das inscrições de retiro), arquivo, assinatura (colunas normalizadas, para lembrar o mapeamento), mapeamento (jsonb), linhas, criadas, atualizadas, ignoradas, desfeita_em.
- `importacao_itens`: o que cada linha fez (`criada` | `atualizada` | `ignorada`), `antes` (como a ficha estava, contém dado pessoal, inclusive CPF; no histórico, `reativar` = linhas apagadas que voltam e `voltar` = situação anterior na turma) e `criados` (inclusive eventos, salinhas e células criados pela importação). É o que permite **desfazer**. Inscrição de servos cria `equipe_membros` com papel `servo` e sem ministério ([ADR-0009](../adr/0009-tipos-de-formulario-e-historico.md)). Na fase B, `importacao_itens` precisa da mesma restrição de acesso de `pessoas_documentos` e de um prazo de guarda.

### Foto na ficha
O enquadramento escolhido fica em `pessoas.foto_zoom` (1 a 4), `foto_x` e `foto_y` (0 a 100); nulos = foto centralizada, sem zoom. Um gatilho zera os três quando `foto_drive_id` muda. Migration `20261218000002_foto_ajuste.sql`.

`pessoas.foto_drive_id` guarda só o código do arquivo no Drive, tirado do link do upload do Form (`open?id=`, `uc?id=`, `/file/d/<id>/`; com vários links, vale o primeiro; link que não é do Drive vira aviso e não grava). Também dá para colar o link no formulário da ficha, ou remover a foto. A ficha e o carômetro mostram a miniatura direto do Drive (`drive.google.com/thumbnail`), com o login do Google de quem abre: o app nunca baixa nem guarda a imagem, e quem não tem acesso à pasta vê a inicial (ADR-0008). Planilha conectada não troca uma foto que já existe (não vira dúvida); importação de arquivo troca.

### `inscricao_respostas` (migration 20261203000001)
pessoa_id, grupo_id, ano_id, evento_id (retiro; vazio = turma), campo (`ano_escolar` ou vazio), pergunta (título da coluna), resposta. Respostas do formulário que não são campo da ficha. Desfazíveis pela importação. **Fase B:** pode ter dado sensível (saúde, se o Form perguntar), então precisa do acesso restrito de `pessoas_documentos`.

### `regras_inscricao` e `inscricoes` (migration 20261218000001, ADR-0012)
- `regras_inscricao`: grupo_id, ano_id, evento_id (vazio = turma do ano), idade_minima, idade_maxima, idade_completa_ate. Uma por grupo, ano e evento. Tudo em branco = a idade não é conferida.
- `inscricoes`: só o que alguém precisou (ou precisa) conferir. Quem está na turma sem linha aqui é uma inscrição confirmada.
  - grupo_id, ano_id, evento_id, pessoa_id (vazio enquanto não há ficha), planilha_id, impressao, linha;
  - `dados` (o que a pessoa respondeu), `atual` (com as correções), `respostas`, `lidos` (o que não deu para aproveitar), `anteriores` (respostas anteriores diferentes), `diferentes_de`;
  - `entrou_em`, `decisao` (`aceita`, `nao_aceita`, `juntada`, `apagada`), `motivo` (inclui `desistiu`, de quem saiu antes de a turma começar), `motivo_texto`, `decidida_em`, `estava_na_turma`, `convite_enviado_em`, `convite_ano`.
- `planilhas_conectadas.inscricoes_conferidas_em`: vazio = a planilha, conectada antes desta tela, ainda vai ser relida uma vez.
- **Apagar de vez** é a exceção ao soft delete: os dados são apagados de verdade e a linha fica vazia, só com a `impressao`.
- Acesso na fase B (RLS, a escrever): secretaria e coordenação geral do grupo, e coordenação geral do Fanuel.

### `lista_espera_config` e `lista_espera` (migration 20261228000400, ADR-0013)
- `lista_espera_config`: uma por grupo e ano. vagas, link_formulario (vai na mensagem), google_id e aba_gid (a aba da espera), nome_planilha, lida_em.
- `lista_espera`: grupo_id, ano_id, chave (nome + nascimento; identifica a mesma pessoa numa nova leitura), linha (ordem da fila), nome, data_nascimento, nascimento_escrito, telefone, responsavel_nome, responsavel_telefone, chamada_em. `deleted_at` = tirada da lista, e a leitura não traz de volta.
- Desde a migration 20261231000200 ([ADR-0017](../adr/0017-espera-do-retiro-nas-mesmas-tabelas.md)), as duas têm `evento_id` (vazio = a turma; preenchido = aquele retiro). `lista_espera` ganha `genero`; `lista_espera_config`, `vagas_femininas` (das vagas do retiro, quantas são de meninas; vazio = não divide).
- Quem espera não tem ficha em `pessoas`.
- Acesso na fase B (RLS, a escrever): o mesmo de `inscricoes`.

### `planilhas_conectadas` e `planilha_respostas` (migration 20261129000002)
- `planilhas_conectadas`: grupo_id, ano_id, destino (`turma` | `retiro` | `servos`, migration 20261203000002), evento_id (retiro; vazio = turma ou servos), tipo_inscricao (`participante` | `servo`), nome, google_id, aba_gid, mapeamento, sincronizada_em. **Nunca guarda a chave do Google.**
- `planilha_respostas`: planilha_id, impressao (SHA-256 da resposta já tratada).

### Fase B
`usuarios` (auth ↔ pessoa, `manutencao_tecnica`), `alteracoes` (auditoria, 12 meses), `acessos` (1 por usuário por dia), `erros_app`, `sistema_status`.

## Views de painéis (planejadas)
`vw_presenca_semanal`, `vw_retencao_crisma`, `vw_retiro_obrigatorio`, `vw_servos_por_ministerio`, `vw_participacao_retiros`, `vw_resumo_celulas` (substitui a aba "Resumo": quantidade, pedidos de saída/entrada, final, inscritos no retiro), `vw_pendencias_evento`. Na fase B, todas usam `security_invoker = true` para respeitar o RLS.

## pares_conferidos
pessoa_a, pessoa_b (pessoa_a é o menor id), tipo (`pessoas_diferentes` | `nao_sao_irmaos` | `irmaos`). Guarda o que alguém conferiu: avisos errados e irmãos confirmados. `irmaos` e `nao_sao_irmaos` do mesmo par se anulam (vale a última resposta). Repetidas e irmãos detectados não são gravados: são calculados na hora. Acesso (fase B): quem pode editar as pessoas.
