# Módulo: histórico

> Camada 1 (técnica). Decisão: [ADR-0009](../../../../docs/tecnica/adr/0009-tipos-de-formulario-e-historico.md).

## Para que serve
Importar planilhas de anos anteriores, já organizadas (não de formulário), em modelos fixos. A planilha vem de um arquivo (.xlsx ou .csv) ou do link do Google, lido uma vez só com a mesma chave das [planilhas conectadas](../../../../docs/tecnica/adr/0007-planilhas-conectadas-com-conta-de-servico.md), sem ficar acompanhando. Usado uma vez por grupo e ano; daqui para frente, os dados entram pelos formulários (`modulos/pessoas/Importar.tsx`).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/pessoas/historico` | `Historico.tsx` | quem edita pessoas | `importar-historico.md` |

## Modelos (`regras.ts`, `modelosDoGrupo`)
| Modelo | Colunas | Grupos | Procura a pessoa em |
|---|---|---|---|
| `divisoes` | Nome completo*, Data de nascimento, Salinha, Célula | com `salinhas` em `grupos.config.modulos` | turma do ano |
| `situacao` | Nome completo*, Data de nascimento, Situação, Data, Motivo ou Observação | todos (Intercâmbio e Crismado só com `crisma_matriculas`) | turma do ano |
| `presencas` | Nome completo*, Data de nascimento, uma coluna por encontro (data no título) | com chamada (`temChamada`) | turma do ano |
| `retiros` | Nome completo*, Data de nascimento, Celular, Retiro*, Data do retiro*, Como, Função | todos | todo o app (cria ficha mínima) |

## Dados
`Repositorio.importarHistorico(PedidoHistorico)` em `core/dados/pglite-historico.ts`. Grava em `importacoes` (`tipo = historico_<modelo>`) e `importacao_itens`, como a importação de formulários. Tabelas tocadas: `salinhas`, `salinha_membros`, `celulas`, `celula_membros`, `crisma_matriculas`/`grupo_participantes` (status, data e motivo da saída), `eventos` (encontros e retiros), `presencas`, `participacoes` e, nos retiros, `pessoas`. Não há migration própria: o tipo de importação vem da `20261203000002_tipos_de_importacao.sql`.

## Formatos aceitos
- **Linha dos títulos** (`montar`, em `core/importacao/planilha.ts`, vale para toda importação): a primeira preenchida, ou a que tem a coluna "Nome…"/"Crismando" quando acima dela há só um cabeçalho (linhas com menos células preenchidas).
- **Chamada do grupo** (`arrumarChamada`): usada nas presenças quando não há coluna de nome nos títulos. Procura nas 10 primeiras linhas a linha das datas e a célula "Faltas"; o nome é a coluna antes dela, o tema é a linha abaixo das datas, e linhas sem nome (totais, legenda) são ignoradas.

## Regras de negócio
1. **Achar a pessoa** (`acharPessoa`): nome normalizado igual = certo (o nascimento desempata); senão, um único nome com semelhança ≥ 0,85 (≥ 0,70 com o mesmo nascimento) = parecido, que a pessoa confirma; nascimento diferente nunca é a mesma pessoa. Mais de um candidato = fica de fora. Nos retiros (`acharPessoas`), quem vai ganhar ficha nova vale para as linhas seguintes: uma ficha por pessoa, com os dados que mais se repetem (`montarLinhas`). Parecido recusado ganha ficha própria nos retiros, menos nos grupos com `grupos.config.retiro_com_inscricao` (Crisma).
2. **Salinhas e células:** a célula é o número que houver no texto, no ministério de tipo `celulas` do grupo (criada se não existir no ano; funcao `participante`). Trocar de salinha ou célula apaga a anterior (`antes.reativar`). A casa não entra: nas planilhas da Crisma ela só organiza a chamada.
3. **Situação:** Saiu → `desistente` (Crisma) ou `saiu`; Intercâmbio → `intercambio`; Crismado → `crismado` (sem data de saída). O valor anterior vai para `antes.voltar`. Sem a coluna Situação, a pessoa escolhe na tela se a lista é de quem saiu ou crismou (fora da Crisma, é sempre de quem saiu); na de quem saiu, observação com "interc" vira intercâmbio.
4. **Presenças:** P ou 0 = presente; F ou 1 = falta; J = justificada; A = atraso (as chamadas da Crisma usam 0/1 em 2025 e P/F/A/J em 2026). Vale sempre o ano escolhido (`lerEncontro`): título sem ano, ou data como número, entra nele; data escrita de outro ano fica de fora, também nos retiros. Acha o encontro ou retiro do dia; se não houver, cria um encontro com o tema que vier depois da data no título. Não sobrescreve marcação existente. Dia marcado como retiro na tela (`PedidoHistorico.retiros`) vai para o retiro com aquele nome, e quem esteve presente ou atrasado ganha a participação.
5. **Retiros:** acha o retiro pelo nome (`serie` = nome normalizado) no grupo e no ano, ou cria. Participação com `status_inscricao = 'confirmado'`.
6. Reimportar a mesma planilha não duplica nada.
7. "Desfazer" (o mesmo das inscrições): apaga o que foi criado, reativa o que foi apagado e volta a situação na turma.

## Testes
`historico.test.ts`: modelos por grupo, colunas e valores, achar a pessoa, leitura das presenças (também com datas em número, como vêm pelo link), linha dos títulos, lista sem Situação, chamada do grupo, e importar + desfazer os quatro modelos sobre o seed fictício.
