# Módulo Inscrições

## Para que serve
Conferir quem se inscreveu antes de entrar na turma: quem não tem problema entra direto; quem tem espera com o motivo.

## Grupos que usam
Os que têm `'inscricoes'` em `modulos` (`core/dados/base.ts`): hoje só a Crisma. `conferir_inscricoes_desde` diz a partir de que ano quem já está na turma também é conferido (dado faltando e ficha repetida); a idade é conferida em qualquer ano que tenha regra.

## Telas
| Rota | Tela | Quem acessa | Manual |
|---|---|---|---|
| `/g/:grupo/inscricoes` | `Inscricoes.tsx` | secretaria e coordenação geral do grupo, coordenação geral do Fanuel | [conferir-inscricoes.md](../../../../docs/manual/conferir-inscricoes.md) |

O Início do grupo avisa quantas esperam. A aba **Salinhas** (`/g/:grupo/inscricoes/salinhas`) é do módulo [salinhas](../salinhas/README.md).

## Arquivos
- `regras.ts`: funções puras (problemas, listas, efeito da regra, convites, mensagens).
- `carregar.ts`: junta os dados e põe na turma quem ficou sem problema (`confirmarProntas`, chamada depois de cada decisão, mudança de regra e leitura da planilha).
- `triagem.ts`: separa as respostas da planilha (conectada ou arquivo) em quem entra e quem espera; relê uma vez as planilhas antigas.
- `core/dados/pglite-inscricoes.ts`: SQL (ler, decidir, desfazer, apagar de vez, convites).

## Regras de negócio
- **Problemas:** idade fora da regra; data, celular ou CPF que não deu para ler (resolvido quando o campo é preenchido); sem nascimento; sem celular nenhum (da pessoa ou do responsável); respondeu de novo com dados diferentes; parece (ou é) alguém que já existe. CPF em branco não segura.
- **Mesma pessoa** sem nada diferente: o app junta sozinho. Com dúvida, é preciso responder antes de aceitar como exceção.
- **Correções** feitas no app não são desfeitas pela planilha: resposta já tratada não é lida de novo, e campo que repete o que a pessoa tinha respondido não conta como novidade.
- **Não aceitar** não apaga; a pessoa sai de turma, chamada, faltas, painel e carômetro e não volta por importação.
- **Regra de idade:** ninguém sai da turma sozinho quando ela muda. Decisões feitas à mão não mudam. No ano novo o app sugere a do ano anterior, sem salvar.
- **Convidar para <ano>:** não aceitos no ano anterior por serem novos demais, que cabem na regra do ano. Quem já se inscreveu (antes ou depois do convite, reconhecido como a mesma pessoa) aparece como **Já se inscreveu**, no fim, e não conta no número. O app não envia nada.

## Testes
`regras.test.ts` e `core/dados/pglite-inscricoes.test.ts` (inclui abrir um banco anterior à tela com 320 inscrições inventadas).

## Pendências
- Fila de espera, pagamento, retiros e outros grupos: fora do escopo (o modelo tem `evento_id`).
- Duas fichas na turma, as duas com história: o app não junta sozinho.
- **A validar:** tempo de guarda dos não aceitos; regra de acesso no banco (fase B).
